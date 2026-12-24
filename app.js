(() => {
  "use strict";

  const CANVAS_SIZE = 1200;

  // Frame cutout geometry derived from assets/frame_raw.png (2048x2048)
  // Transparent center bbox: (463, 463, 1585, 1583) => center ~ (0.5, 0.4995), diameter ~ 0.548
  const CUTOUT_CENTER_X = CANVAS_SIZE * 0.5;
  const CUTOUT_CENTER_Y = CANVAS_SIZE * 0.4995;
  const CUTOUT_DIAMETER = CANVAS_SIZE * 0.565; // Slightly larger than hole for seamless bleed under white ring

  const FRAME_SOURCES = ["./assets/frame.webp", "./assets/frame.png"];

  // DOM references
  const canvas = document.getElementById("dpCanvas");
  const ctx = canvas.getContext("2d");
  const canvasWrapper = document.getElementById("canvasWrapper");
  const frameLoader = document.getElementById("frameLoader");
  const uploadOverlayBtn = document.getElementById("uploadOverlayBtn");
  const uploadBtn = document.getElementById("uploadBtn");
  const uploadBtnText = document.getElementById("uploadBtnText");
  const imageInput = document.getElementById("imageInput");
  const editControls = document.getElementById("editControls");
  const gestureHint = document.getElementById("gestureHint");

  const zoomSlider = document.getElementById("zoomSlider");
  const zoomValue = document.getElementById("zoomValue");
  const zoomInBtn = document.getElementById("zoomInBtn");
  const zoomOutBtn = document.getElementById("zoomOutBtn");
  const rotateLeftBtn = document.getElementById("rotateLeftBtn");
  const rotateRightBtn = document.getElementById("rotateRightBtn");
  const flipBtn = document.getElementById("flipBtn");
  const resetBtn = document.getElementById("resetBtn");

  const circleGuide = document.getElementById("circleGuide");
  const circleGuideToggle = document.getElementById("circleGuideToggle");

  const downloadBtn = document.getElementById("downloadBtn");
  const shareBtn = document.getElementById("shareBtn");
  const toastEl = document.getElementById("toast");

  // App state
  const state = {
    frameImg: null,
    userImg: null,
    baseScale: 1, // Scale that covers the circular cutout cleanly
    zoom: 1,
    offsetX: 0, // Offset in canvas pixels from cutout center
    offsetY: 0,
    rotation: 0, // Degrees (multiples of 90)
    flipX: 1,
    isReady: false,
  };

  // Pointer & pinch tracking
  const activePointers = new Map();
  let lastPinchDist = null;
  let lastDragCenter = null;
  let toastTimer = null;

  // Show toast message
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("show");
    }, 2600);
  }

  // Load frame image with fallback
  function loadFrame(sources, idx = 0) {
    if (idx >= sources.length) {
      frameLoader.innerHTML = "<span>Failed to load frame. Please refresh.</span>";
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      state.frameImg = img;
      state.isReady = true;
      frameLoader.classList.add("hidden");
      render();
    };
    img.onerror = () => loadFrame(sources, idx + 1);
    img.src = sources[idx];
  }

  // Compute scale so uploaded image nicely fills the circular cutout
  function computeBaseScale(img, rotation) {
    const isRotated90 = Math.abs(rotation % 180) === 90;
    const imgW = isRotated90 ? img.naturalHeight : img.naturalWidth;
    const imgH = isRotated90 ? img.naturalWidth : img.naturalHeight;
    // Cover the cutout circle (so shorter side fills the cutout diameter)
    return Math.max(CUTOUT_DIAMETER / imgW, CUTOUT_DIAMETER / imgH);
  }

  function resetTransform() {
    if (!state.userImg) return;
    state.rotation = 0;
    state.flipX = 1;
    state.baseScale = computeBaseScale(state.userImg, state.rotation);
    state.zoom = 1;
    state.offsetX = 0;
    state.offsetY = 0;
    syncZoomUI();
    render();
  }

  function clampZoom(val) {
    return Math.min(4, Math.max(0.5, val));
  }

  function syncZoomUI() {
    zoomSlider.value = state.zoom.toFixed(2);
    zoomValue.textContent = `${Math.round(state.zoom * 100)}%`;
  }

  function enableEditingUI(enabled) {
    editControls.classList.toggle("disabled", !enabled);
    editControls.setAttribute("aria-disabled", String(!enabled));
    [
      zoomSlider,
      zoomInBtn,
      zoomOutBtn,
      rotateLeftBtn,
      rotateRightBtn,
      flipBtn,
      resetBtn,
      downloadBtn,
    ].forEach((el) => {
      el.disabled = !enabled;
    });

    if (enabled) {
      uploadOverlayBtn.classList.add("hidden");
      uploadBtnText.textContent = "Change Photo";
      gestureHint.querySelector("span").textContent =
        "Drag photo to reposition • Pinch or scroll to zoom";
      if (canShareFiles()) {
        shareBtn.hidden = false;
        shareBtn.disabled = false;
      }
    } else {
      uploadOverlayBtn.classList.remove("hidden");
      uploadBtnText.textContent = "Upload Photo";
      shareBtn.hidden = true;
      shareBtn.disabled = true;
    }
  }

  function canShareFiles() {
    return (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function"
    );
  }

  // Render full 1200x1200 composite
  function render() {
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Subtle navy backdrop behind transparent hole when no photo is loaded
    ctx.fillStyle = "#0e144f";
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    if (state.userImg) {
      // Clip user photo to a slightly oversized circle so it stays neatly behind the white ring
      // and never shows awkwardly through distant corner cutouts
      ctx.save();
      ctx.beginPath();
      ctx.arc(CUTOUT_CENTER_X, CUTOUT_CENTER_Y, CANVAS_SIZE * 0.43, 0, Math.PI * 2);
      ctx.clip();

      const scale = state.baseScale * state.zoom;
      ctx.translate(CUTOUT_CENTER_X + state.offsetX, CUTOUT_CENTER_Y + state.offsetY);
      ctx.rotate((state.rotation * Math.PI) / 180);
      ctx.scale(scale * state.flipX, scale);

      const drawW = state.userImg.naturalWidth;
      const drawH = state.userImg.naturalHeight;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(state.userImg, -drawW / 2, -drawH / 2, drawW, drawH);

      ctx.restore();
    }

    // Draw the frame on top
    if (state.frameImg) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(state.frameImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }
  }

  // Handle user photo file
  function handleFile(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Please select a valid image file (JPG, PNG, WebP).");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        state.userImg = img;
        resetTransform();
        enableEditingUI(true);
        showToast("Photo loaded! Drag to adjust inside the circle.");
      };
      img.onerror = () => {
        showToast("Could not read this image. Please try another photo.");
      };
      img.src = e.target.result;
    };
    reader.onerror = () => {
      showToast("Failed to load file. Please try again.");
    };
    reader.readAsDataURL(file);
  }

  // Convert client pointer delta to canvas pixel delta
  function getCanvasScaleRatio() {
    const rect = canvas.getBoundingClientRect();
    return CANVAS_SIZE / Math.max(rect.width, 1);
  }

  // Pointer event handlers (Mouse + Touch drag + Two-finger pinch zoom)
  canvasWrapper.addEventListener("pointerdown", (e) => {
    if (!state.userImg) return;
    canvasWrapper.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvasWrapper.classList.add("is-dragging");

    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      lastDragCenter = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
      };
    } else if (activePointers.size === 1) {
      lastDragCenter = { x: e.clientX, y: e.clientY };
      lastPinchDist = null;
    }
  });

  canvasWrapper.addEventListener("pointermove", (e) => {
    if (!state.userImg || !activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const ratio = getCanvasScaleRatio();

    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const center = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
      };

      if (lastPinchDist && lastPinchDist > 0) {
        state.zoom = clampZoom(state.zoom * (dist / lastPinchDist));
        syncZoomUI();
      }
      if (lastDragCenter) {
        state.offsetX += (center.x - lastDragCenter.x) * ratio;
        state.offsetY += (center.y - lastDragCenter.y) * ratio;
      }
      lastPinchDist = dist;
      lastDragCenter = center;
      render();
    } else if (activePointers.size === 1 && lastDragCenter) {
      state.offsetX += (e.clientX - lastDragCenter.x) * ratio;
      state.offsetY += (e.clientY - lastDragCenter.y) * ratio;
      lastDragCenter = { x: e.clientX, y: e.clientY };
      render();
    }
  });

  function onPointerEnd(e) {
    activePointers.delete(e.pointerId);
    if (activePointers.size === 1) {
      const remaining = Array.from(activePointers.values())[0];
      lastDragCenter = { x: remaining.x, y: remaining.y };
      lastPinchDist = null;
    } else if (activePointers.size === 0) {
      lastDragCenter = null;
      lastPinchDist = null;
      canvasWrapper.classList.remove("is-dragging");
    }
  }

  canvasWrapper.addEventListener("pointerup", onPointerEnd);
  canvasWrapper.addEventListener("pointercancel", onPointerEnd);

  // Wheel zoom on desktop
  canvasWrapper.addEventListener(
    "wheel",
    (e) => {
      if (!state.userImg) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 1.07 : 0.93;
      state.zoom = clampZoom(state.zoom * delta);
      syncZoomUI();
      render();
    },
    { passive: false }
  );

  // Drag-and-drop file upload onto the stage
  ["dragenter", "dragover"].forEach((evt) => {
    canvasWrapper.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      canvasWrapper.classList.add("drag-over");
    });
  });

  ["dragleave", "drop"].forEach((evt) => {
    canvasWrapper.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      canvasWrapper.classList.remove("drag-over");
    });
  });

  canvasWrapper.addEventListener("drop", (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFile(file);
  });

  // Upload triggers
  uploadBtn.addEventListener("click", () => imageInput.click());
  uploadOverlayBtn.addEventListener("click", () => imageInput.click());
  imageInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    imageInput.value = "";
  });

  // Zoom controls
  zoomSlider.addEventListener("input", (e) => {
    state.zoom = clampZoom(parseFloat(e.target.value));
    syncZoomUI();
    render();
  });

  zoomInBtn.addEventListener("click", () => {
    state.zoom = clampZoom(state.zoom + 0.12);
    syncZoomUI();
    render();
  });

  zoomOutBtn.addEventListener("click", () => {
    state.zoom = clampZoom(state.zoom - 0.12);
    syncZoomUI();
    render();
  });

  // Rotate / Flip / Reset
  rotateLeftBtn.addEventListener("click", () => {
    if (!state.userImg) return;
    state.rotation = (state.rotation - 90 + 360) % 360;
    state.baseScale = computeBaseScale(state.userImg, state.rotation);
    render();
  });

  rotateRightBtn.addEventListener("click", () => {
    if (!state.userImg) return;
    state.rotation = (state.rotation + 90) % 360;
    state.baseScale = computeBaseScale(state.userImg, state.rotation);
    render();
  });

  flipBtn.addEventListener("click", () => {
    if (!state.userImg) return;
    state.flipX *= -1;
    render();
  });

  resetBtn.addEventListener("click", () => {
    resetTransform();
    showToast("Photo reset to center.");
  });

  // Circle guide toggle
  circleGuideToggle.addEventListener("change", (e) => {
    circleGuide.classList.toggle("active", e.target.checked);
  });

  // Export helper
  function canvasToBlob() {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/png", 1.0);
    });
  }

  function getFilename() {
    return "wisdom-ernakulam-dp-2027.png";
  }

  // Download DP
  downloadBtn.addEventListener("click", async () => {
    if (!state.userImg || !state.frameImg) return;
    render();
    try {
      const blob = await canvasToBlob();
      if (!blob) throw new Error("Blob creation failed");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = getFilename();
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast("DP downloaded! Ready for WhatsApp & Facebook.");
    } catch {
      showToast("Unable to download image. Please try a different browser.");
    }
  });

  // Native Web Share (mobile WhatsApp / Facebook sharing)
  shareBtn.addEventListener("click", async () => {
    if (!state.userImg || !state.frameImg) return;
    render();
    try {
      const blob = await canvasToBlob();
      if (!blob) return;
      const file = new File([blob], getFilename(), { type: "image/png" });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "Ernakulam District Mujahid Adarsha Sammelanam 2027",
          text: "Join us on January 10, 2027 at Pallikkara!",
        });
      } else {
        showToast("Use Download DP to save and share.");
      }
    } catch (err) {
      if (err && err.name !== "AbortError") {
        showToast("Share canceled or unsupported — tap Download DP instead.");
      }
    }
  });

  // Start loading the frame
  loadFrame(FRAME_SOURCES);
})();
