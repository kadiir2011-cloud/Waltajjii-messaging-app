(function initWaltajjiiVideoMessageStudio() {
  "use strict";

  const MAX_DURATION_MS = 45 * 1000;
  const MAX_FILE_BYTES = 8 * 1024 * 1024;
  const studios = [];

  function authToken() {
    try { return typeof token === "string" ? token : null; }
    catch { return null; }
  }

  function activeContext(kind) {
    if (kind === "direct") {
      const target = document.getElementById("recipient");
      return target && target.value ? String(target.value) : null;
    }
    try {
      return typeof activeGroupId !== "undefined" && activeGroupId
        ? String(activeGroupId) : null;
    } catch { return null; }
  }

  function formatTime(milliseconds) {
    const seconds = Math.max(0, Math.floor(milliseconds / 1000));
    return "00:" + String(seconds).padStart(2, "0");
  }

  function chooseMimeType() {
    if (!window.MediaRecorder) return "";
    const choices = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
      "video/mp4"
    ];
    return choices.find(function (type) {
      return MediaRecorder.isTypeSupported(type);
    }) || "";
  }

  function buildStudio(kind, form, fileInput) {
    if (!form || !fileInput) return;
    const submit = form.querySelector('button[type="submit"]');
    const root = document.createElement("section");
    root.className = "wt-video-studio";
    root.setAttribute("aria-label", kind === "group" ? "Group video message recorder" : "Video message recorder");

    const heading = document.createElement("strong");
    heading.className = "wt-video-studio-heading";
    heading.textContent = "🎥 Video message";

    const actions = document.createElement("div");
    actions.className = "wt-video-studio-actions";

    function makeButton(label, className) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = className || "secondary";
      button.textContent = label;
      return button;
    }

    const record = makeButton("Record video", "wt-video-record");
    const flip = makeButton("Switch camera", "secondary");
    const pause = makeButton("Pause", "secondary");
    const stop = makeButton("Finish", "secondary");
    const discard = makeButton("Discard", "danger");
    const attach = makeButton("Attach video", "wt-video-attach");
    pause.hidden = true;
    stop.hidden = true;
    discard.hidden = true;
    attach.hidden = true;
    actions.append(record, flip, pause, stop, discard, attach);

    const status = document.createElement("p");
    status.className = "wt-video-studio-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.textContent = "Record a short clip, preview it, then attach it to your message.";

    const timer = document.createElement("span");
    timer.className = "wt-video-studio-timer";
    timer.textContent = "00:00 / 00:45";
    timer.hidden = true;

    const preview = document.createElement("video");
    preview.className = "wt-video-studio-preview";
    preview.playsInline = true;
    preview.controls = true;
    preview.hidden = true;
    preview.setAttribute("aria-label", "Video message preview");

    root.append(heading, actions, timer, preview, status);
    if (submit) form.insertBefore(root, submit);
    else form.appendChild(root);

    const state = {
      kind: kind,
      recorder: null,
      stream: null,
      chunks: [],
      file: null,
      objectUrl: null,
      startedAt: 0,
      elapsed: 0,
      timerId: null,
      discard: false,
      tooLarge: false,
      facingMode: "user",
      boundContext: null,
      settingInput: false
    };

    function stopTimer() {
      if (state.timerId) window.clearInterval(state.timerId);
      state.timerId = null;
    }

    function stopTracks() {
      if (state.stream) state.stream.getTracks().forEach(function (track) { track.stop(); });
      state.stream = null;
      preview.srcObject = null;
    }

    function releasePreview() {
      if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
      state.objectUrl = null;
      preview.removeAttribute("src");
      preview.load();
    }

    function clearAttachedFile() {
      state.settingInput = true;
      fileInput.value = "";
      state.settingInput = false;
      state.file = null;
      state.boundContext = null;
    }

    function reset(announce) {
      stopTimer();
      if (state.recorder && state.recorder.state !== "inactive") {
        state.discard = true;
        try { state.recorder.stop(); } catch (_) {}
      }
      stopTracks();
      releasePreview();
      if (state.file) clearAttachedFile();
      else state.boundContext = null;
      state.recorder = null;
      state.chunks = [];
      state.elapsed = 0;
      state.tooLarge = false;
      state.discard = false;
      state.startedAt = 0;
      record.hidden = false;
      record.textContent = "Record video";
      flip.hidden = false;
      pause.hidden = true;
      stop.hidden = true;
      discard.hidden = true;
      attach.hidden = true;
      attach.disabled = false;
      timer.hidden = true;
      preview.hidden = true;
      status.textContent = announce || "Ready to record another video message.";
    }

    function updateTimer() {
      const elapsed = state.elapsed + (state.recorder && state.recorder.state === "recording"
        ? Date.now() - state.startedAt : 0);
      timer.textContent = formatTime(elapsed) + " / 00:45";
      if (elapsed >= MAX_DURATION_MS && state.recorder && state.recorder.state !== "inactive") {
        state.elapsed = MAX_DURATION_MS;
        status.textContent = "45-second limit reached. Finishing your clip…";
        try { state.recorder.stop(); } catch (_) {}
      }
    }

    function finishRecording() {
      stopTimer();
      stopTracks();
      pause.hidden = true;
      stop.hidden = true;
      flip.hidden = false;
      timer.hidden = false;
      timer.textContent = formatTime(state.elapsed) + " / 00:45";

      if (state.discard) {
        state.chunks = [];
        state.discard = false;
        reset("Video recording discarded.");
        return;
      }

      const recorderType = state.recorder && state.recorder.mimeType ? state.recorder.mimeType : "video/webm";
      const blob = new Blob(state.chunks, { type: recorderType.split(";")[0] || "video/webm" });
      state.chunks = [];
      if (!blob.size) {
        reset("No video was captured. Check camera permission and try again.");
        return;
      }
      if (state.tooLarge || blob.size > MAX_FILE_BYTES) {
        reset("This clip exceeds the 8 MB safety limit. Record a shorter clip or lower the camera resolution.");
        return;
      }

      const extension = blob.type.indexOf("mp4") >= 0 ? "mp4" : "webm";
      state.file = new File([blob], "waltajjii-video-message." + extension, { type: blob.type });
      state.boundContext = state.boundContext || activeContext(kind);
      releasePreview();
      state.objectUrl = URL.createObjectURL(blob);
      preview.src = state.objectUrl;
      preview.hidden = false;
      preview.load();
      record.hidden = false;
      record.textContent = "Record again";
      attach.hidden = false;
      discard.hidden = false;
      status.textContent = "Preview your clip. Attach it to the message when ready.";
    }

    async function startRecording() {
      if (!authToken()) {
        status.textContent = "Please log in before recording a video message.";
        return;
      }
      if (!activeContext(kind)) {
        status.textContent = kind === "group" ? "Open a group before recording." : "Choose a recipient before recording.";
        return;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
        status.textContent = "Video recording is not supported in this browser. You can still attach a video file.";
        return;
      }
      const mimeType = chooseMimeType();
      if (!mimeType) {
        status.textContent = "This browser does not offer a supported video recording format. Please attach a video file instead.";
        return;
      }

      reset("");
      state.boundContext = activeContext(kind);
      status.textContent = "Requesting camera and microphone permission…";
      try {
        state.stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: state.facingMode },
            width: { ideal: 640, max: 960 },
            height: { ideal: 360, max: 540 },
            frameRate: { ideal: 20, max: 24 }
          },
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        });
        preview.srcObject = state.stream;
        preview.muted = true;
        preview.hidden = false;
        await preview.play().catch(function () {});
        state.recorder = new MediaRecorder(state.stream, {
          mimeType: mimeType,
          videoBitsPerSecond: 850000,
          audioBitsPerSecond: 64000
        });
        state.chunks = [];
        state.elapsed = 0;
        state.tooLarge = false;
        state.discard = false;
        state.startedAt = Date.now();
        state.recorder.addEventListener("dataavailable", function (event) {
          if (!event.data || !event.data.size) return;
          state.chunks.push(event.data);
          const total = state.chunks.reduce(function (sum, chunk) { return sum + chunk.size; }, 0);
          if (total > MAX_FILE_BYTES) {
            state.tooLarge = true;
            status.textContent = "Clip reached the 8 MB safety limit. Stopping recording…";
            if (state.recorder && state.recorder.state !== "inactive") state.recorder.stop();
          }
        });
        state.recorder.addEventListener("stop", finishRecording, { once: true });
        state.recorder.start(1000);
        record.hidden = true;
        flip.hidden = true;
        pause.hidden = false;
        stop.hidden = false;
        discard.hidden = false;
        attach.hidden = true;
        timer.hidden = false;
        status.textContent = "Recording… Keep the clip under 45 seconds.";
        state.timerId = window.setInterval(updateTimer, 200);
      } catch (error) {
        stopTracks();
        state.recorder = null;
        preview.hidden = true;
        record.hidden = false;
        flip.hidden = false;
        pause.hidden = true;
        stop.hidden = true;
        discard.hidden = true;
        timer.hidden = true;
        status.textContent = error && error.name === "NotAllowedError"
          ? "Camera or microphone permission was denied. Allow access in your browser and try again."
          : "Could not start recording. Check that your camera is available and not being used by another app.";
      }
    }

    record.addEventListener("click", function () {
      if (state.file) reset("Previous clip cleared. Starting a new recording…");
      startRecording();
    });

    flip.addEventListener("click", function () {
      state.facingMode = state.facingMode === "user" ? "environment" : "user";
      flip.textContent = state.facingMode === "user" ? "Use front camera" : "Use rear camera";
      status.textContent = state.facingMode === "user" ? "Front camera selected for the next recording." : "Rear camera selected for the next recording.";
    });

    pause.addEventListener("click", function () {
      if (!state.recorder) return;
      if (state.recorder.state === "recording") {
        state.elapsed += Date.now() - state.startedAt;
        state.recorder.pause();
        pause.textContent = "Resume";
        status.textContent = "Recording paused.";
        updateTimer();
      } else if (state.recorder.state === "paused") {
        state.startedAt = Date.now();
        state.recorder.resume();
        pause.textContent = "Pause";
        status.textContent = "Recording resumed.";
      }
    });

    stop.addEventListener("click", function () {
      if (state.recorder && state.recorder.state !== "inactive") {
        if (state.recorder.state === "recording") state.elapsed += Date.now() - state.startedAt;
        state.recorder.stop();
      }
    });

    discard.addEventListener("click", function () {
      if (state.recorder && state.recorder.state !== "inactive") {
        state.discard = true;
        state.recorder.stop();
      } else {
        reset("Video recording discarded.");
      }
    });

    attach.addEventListener("click", function () {
      if (!state.file) {
        status.textContent = "Record and preview a clip before attaching it.";
        return;
      }
      if (activeContext(kind) !== state.boundContext) {
        status.textContent = "This clip belongs to a different conversation. Return to that conversation or discard and record again.";
        return;
      }
      try {
        const transfer = new DataTransfer();
        transfer.items.add(state.file);
        fileInput.files = transfer.files;
        state.settingInput = true;
        fileInput.dispatchEvent(new Event("change", { bubbles: true }));
        state.settingInput = false;
        status.textContent = "Video attached. Add a caption if you wish, then press Send.";
        attach.textContent = "Video attached";
        attach.disabled = true;
      } catch (_) {
        const download = document.createElement("a");
        download.href = state.objectUrl;
        download.download = state.file.name;
        download.className = "wt-video-download-fallback";
        download.textContent = "Download recorded clip";
        status.textContent = "Automatic attachment is unavailable in this browser. Download the clip, then select it with the file picker.";
        status.appendChild(document.createTextNode(" "));
        status.appendChild(download);
      }
    });

    fileInput.addEventListener("change", function () {
      if (state.settingInput) return;
      if (state.file && fileInput.files && fileInput.files[0] !== state.file) {
        state.file = null;
        state.boundContext = null;
        releasePreview();
        preview.hidden = true;
        attach.hidden = true;
        attach.disabled = false;
        discard.hidden = true;
        record.hidden = false;
        record.textContent = "Record video";
        status.textContent = "A different attachment was selected; it will be sent instead.";
      }
    });

    form.addEventListener("submit", function (event) {
      if (!state.file) return;
      if (activeContext(kind) !== state.boundContext) {
        event.preventDefault();
        event.stopImmediatePropagation();
        status.textContent = "Sending blocked: this video was recorded for a different conversation. Return to its original conversation or discard it.";
        return;
      }
      if (!fileInput.files || fileInput.files[0] !== state.file) {
        event.preventDefault();
        event.stopImmediatePropagation();
        status.textContent = "Attach the recorded video again before sending.";
      }
    }, true);

    const sendStatus = document.getElementById(kind === "group" ? "group-status" : "status");
    if (sendStatus) {
      const sendObserver = new MutationObserver(function () {
        const sent = /message with media sent|group message sent/i.test(sendStatus.textContent || "");
        if (!sent || !state.file || (fileInput.files && fileInput.files.length)) return;
        state.file = null;
        state.boundContext = null;
        releasePreview();
        preview.hidden = true;
        attach.hidden = true;
        discard.hidden = true;
        attach.disabled = false;
        record.hidden = false;
        record.textContent = "Record video";
        status.textContent = "Video message sent.";
      });
      sendObserver.observe(sendStatus, { childList: true, characterData: true, subtree: true });
    }

    window.addEventListener("pagehide", function () {
      stopTimer();
      stopTracks();
      releasePreview();
    });

    studios.push({ kind: kind, state: state, root: root });
  }

  buildStudio("direct", document.getElementById("message-form"), document.getElementById("media-input"));
  buildStudio("group", document.getElementById("group-message-form"), document.getElementById("group-media-input"));

  function enhanceVoiceAudio(container) {
    if (!container) return;
    container.querySelectorAll(".message audio, .voice-player audio").forEach(function (audio) {
      if (audio.dataset.wtVoiceEnhanced === "true") return;
      audio.dataset.wtVoiceEnhanced = "true";
      const player = audio.closest(".voice-player") || audio.parentElement;
      let waveform = player.querySelector(".voice-waveform");
      if (!waveform) {
        waveform = document.createElement("div");
        waveform.className = "voice-waveform wt-voice-waveform-live";
        for (let index = 0; index < 32; index++) {
          const bar = document.createElement("span");
          bar.style.height = (7 + ((index * 13 + 5) % 19)) + "px";
          waveform.appendChild(bar);
        }
        audio.parentNode.insertBefore(waveform, audio);
      }
      waveform.setAttribute("role", "slider");
      waveform.setAttribute("tabindex", "0");
      waveform.setAttribute("aria-label", "Seek voice message");
      waveform.setAttribute("aria-valuemin", "0");
      waveform.setAttribute("aria-valuemax", "100");
      waveform.setAttribute("aria-valuenow", "0");
      const time = document.createElement("small");
      time.className = "wt-voice-time";
      time.textContent = "00:00 / --:--";
      if (!player.querySelector(".wt-voice-time")) audio.insertAdjacentElement("afterend", time);

      let speed = player.querySelector(".wt-voice-speed");
      if (!speed && !player.querySelector(".voice-player-top select")) {
        speed = document.createElement("select");
        speed.className = "wt-voice-speed";
        speed.setAttribute("aria-label", "Voice playback speed");
        [["0.75","0.75×"],["1","1×"],["1.25","1.25×"],["1.5","1.5×"],["2","2×"]].forEach(function (item) {
          const option = document.createElement("option");
          option.value = item[0];
          option.textContent = item[1];
          speed.appendChild(option);
        });
        waveform.insertAdjacentElement("beforebegin", speed);
      }
      if (speed) speed.addEventListener("change", function () { audio.playbackRate = Number(speed.value); });

      function timeLabel(value) {
        if (!Number.isFinite(value) || value < 0) return "--:--";
        const seconds = Math.floor(value);
        return String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
      }
      function update() {
        const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
        const ratio = duration > 0 ? Math.min(1, Math.max(0, audio.currentTime / duration)) : 0;
        const bars = waveform.querySelectorAll("span");
        bars.forEach(function (bar, index) { bar.classList.toggle("is-played", index / bars.length <= ratio); });
        waveform.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
        waveform.setAttribute("aria-valuetext", timeLabel(audio.currentTime) + " of " + timeLabel(duration));
        time.textContent = timeLabel(audio.currentTime) + " / " + timeLabel(duration);
      }
      function seekFromEvent(event) {
        const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
        if (!duration) return;
        const bounds = waveform.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.left) / Math.max(1, bounds.width)));
        audio.currentTime = ratio * duration;
        update();
      }
      waveform.addEventListener("click", seekFromEvent);
      waveform.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") return;
        event.preventDefault();
        const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
        if (!duration) return;
        if (event.key === "Home") audio.currentTime = 0;
        else if (event.key === "End") audio.currentTime = duration;
        else audio.currentTime = Math.max(0, Math.min(duration, audio.currentTime + (event.key === "ArrowRight" ? 5 : -5)));
        update();
      });
      ["timeupdate","loadedmetadata","durationchange","seeked","play","pause","ended"].forEach(function (name) {
        audio.addEventListener(name, update);
      });
      update();
    });
  }

  const messageContainers = [
    document.getElementById("messages"),
    document.getElementById("group-messages")
  ].filter(Boolean);
  messageContainers.forEach(function (container) {
    enhanceVoiceAudio(container);
    const observer = new MutationObserver(function () { enhanceVoiceAudio(container); });
    observer.observe(container, { childList: true, subtree: true });
  });
})();