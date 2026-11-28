const FOCUS_SECONDS = 25 * 60;
const SHORT_BREAK_SECONDS = 5 * 60;
const LONG_BREAK_SECONDS = 15 * 60;
const STORAGE_KEY = "pomodoroTimerState";
const MODE_DURATIONS = {
  focus: FOCUS_SECONDS,
  shortBreak: SHORT_BREAK_SECONDS,
  longBreak: LONG_BREAK_SECONDS,
};

const state = {
  mode: "focus",
  remainingSeconds: FOCUS_SECONDS,
  endTimestamp: null,
  running: false,
  hasStarted: false,
  completedSessions: 0,
};

const timerLabel = document.querySelector("#timer-label");
const startButton = document.querySelector("#start-button");
const resetButton = document.querySelector("#reset-button");
const focusModeButton = document.querySelector("#focus-mode");
const shortBreakModeButton = document.querySelector("#short-break-mode");
const longBreakModeButton = document.querySelector("#long-break-mode");
const sessionCount = document.querySelector("#session-count");
const progressRing = document.querySelector(".progress-ring-progress");
const timerRing = document.querySelector(".timer-ring");

const ringRadius = Number(progressRing.getAttribute("r"));
const ringCircumference = 2 * Math.PI * ringRadius;
let countdownInterval = null;
let audioContext = null;

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function render() {
  timerLabel.textContent = formatTime(state.remainingSeconds);
  startButton.textContent = state.running
    ? "Pause"
    : state.hasStarted
      ? "Resume"
      : "Start";
  startButton.disabled = state.remainingSeconds === 0;
  sessionCount.textContent = `Completed sessions: ${state.completedSessions}`;

  const buttons = [
    [focusModeButton, "focus"],
    [shortBreakModeButton, "shortBreak"],
    [longBreakModeButton, "longBreak"],
  ];

  buttons.forEach(([button, mode]) => {
    const isActive = state.mode === mode;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });

  updateProgressRing();
  document.title = state.running
    ? `${formatTime(state.remainingSeconds)} - Pomodoro Timer`
    : "Pomodoro Timer";
}

function startTimer() {
  if (state.running) {
    updateCountdown();
    state.running = false;
    state.endTimestamp = null;
    window.clearInterval(countdownInterval);
    countdownInterval = null;
    saveState();
    render();
    return;
  }

  enableAudio();
  state.running = true;
  state.hasStarted = true;
  state.endTimestamp = Date.now() + state.remainingSeconds * 1000;
  saveState();
  render();
  updateCountdown();
  countdownInterval = window.setInterval(updateCountdown, 250);
}

function resetTimer() {
  window.clearInterval(countdownInterval);
  countdownInterval = null;
  state.running = false;
  state.hasStarted = false;
  state.remainingSeconds = MODE_DURATIONS[state.mode];
  state.endTimestamp = null;
  saveState();
  render();
}

async function switchMode(mode) {
  if (!Object.prototype.hasOwnProperty.call(MODE_DURATIONS, mode)) {
    return;
  }

  await enableAudio();
  window.clearInterval(countdownInterval);
  countdownInterval = null;
  state.mode = mode;
  state.remainingSeconds = MODE_DURATIONS[mode];
  state.endTimestamp = null;
  state.running = false;
  state.hasStarted = false;
  saveState();
  render();
  playCompletionChime();
}

function updateProgressRing() {
  const progress = state.remainingSeconds / MODE_DURATIONS[state.mode];
  const duration = MODE_DURATIONS[state.mode];
  progressRing.style.strokeDasharray = `${ringCircumference} ${ringCircumference}`;
  progressRing.style.strokeDashoffset = String(ringCircumference * (1 - progress));
  timerRing.setAttribute("aria-valuemax", String(duration));
  timerRing.setAttribute("aria-valuenow", String(state.remainingSeconds));
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function isValidStoredState(value) {
  return value !== null
    && typeof value === "object"
    && Object.prototype.hasOwnProperty.call(MODE_DURATIONS, value.mode)
    && Number.isInteger(value.remainingSeconds)
    && value.remainingSeconds >= 0
    && value.remainingSeconds <= MODE_DURATIONS[value.mode]
    && typeof value.running === "boolean"
    && (!Object.prototype.hasOwnProperty.call(value, "hasStarted")
      || typeof value.hasStarted === "boolean")
    && (value.running
      ? Number.isFinite(value.endTimestamp)
      : value.endTimestamp === null)
    && Number.isInteger(value.completedSessions)
    && value.completedSessions >= 0;
}

function restoreState() {
  const savedState = localStorage.getItem(STORAGE_KEY);
  if (!savedState) {
    return;
  }

  let restored;
  try {
    restored = JSON.parse(savedState);
  } catch (error) {
    console.warn("Ignoring invalid saved timer state.", error);
    localStorage.removeItem(STORAGE_KEY);
    return;
  }

  if (!isValidStoredState(restored)) {
    console.warn("Ignoring invalid saved timer state.");
    localStorage.removeItem(STORAGE_KEY);
    return;
  }

  state.mode = restored.mode;
  state.remainingSeconds = restored.remainingSeconds;
  state.endTimestamp = restored.endTimestamp;
  state.running = restored.running;
  state.hasStarted = typeof restored.hasStarted === "boolean"
    ? restored.hasStarted
    : restored.running || restored.remainingSeconds < MODE_DURATIONS[restored.mode];
  state.completedSessions = restored.completedSessions;

  if (state.running) {
    updateCountdown();
    if (state.running) {
      countdownInterval = window.setInterval(updateCountdown, 250);
    }
  } else {
    render();
  }
}

async function enableAudio() {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) {
    return;
  }

  if (!audioContext) {
    audioContext = new AudioContextConstructor();
  }

  if (audioContext.state === "suspended") {
    try {
      await audioContext.resume();
    } catch (error) {
      console.error("Unable to enable timer audio.", error);
    }
  }
}

function playCompletionChime() {
  if (!audioContext || audioContext.state !== "running") {
    return;
  }

  const notes = [660, 880, 990];
  const startTime = audioContext.currentTime;

  notes.forEach((frequency, index) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const noteStart = startTime + index * 0.18;

    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.12, noteStart);
    gain.gain.exponentialRampToValueAtTime(0.001, noteStart + 0.16);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(noteStart);
    oscillator.stop(noteStart + 0.16);
  });
}

function finishTimer() {
  state.remainingSeconds = 0;
  state.endTimestamp = null;
  state.running = false;
  state.hasStarted = false;
  window.clearInterval(countdownInterval);
  countdownInterval = null;

  if (state.mode === "focus") {
    state.completedSessions += 1;
    state.mode = "shortBreak";
    state.remainingSeconds = MODE_DURATIONS.shortBreak;
  }

  saveState();
  render();
  playCompletionChime();
}

function updateCountdown() {
  if (!state.running) {
    return;
  }

  const remainingSeconds = Math.max(
    0,
    Math.ceil((state.endTimestamp - Date.now()) / 1000),
  );

  if (remainingSeconds === 0) {
    finishTimer();
    return;
  }

  if (remainingSeconds !== state.remainingSeconds) {
    state.remainingSeconds = remainingSeconds;
    render();
  }
}

function handleVisibilityChange() {
  if (document.visibilityState === "visible") {
    updateCountdown();
  }
}

startButton.addEventListener("click", startTimer);
resetButton.addEventListener("click", resetTimer);
focusModeButton.addEventListener("click", () => switchMode("focus"));
shortBreakModeButton.addEventListener("click", () => switchMode("shortBreak"));
longBreakModeButton.addEventListener("click", () => switchMode("longBreak"));
document.addEventListener("visibilitychange", handleVisibilityChange);

restoreState();
render();
