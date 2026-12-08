// Cambiá esta constante si alojás el build web de Godot en otra ruta o subcarpeta.
const GAME_PLAY_URL = "./play/";

(function () {
	const playBtn = document.getElementById("play-btn");
	const fullscreenBtn = document.getElementById("fullscreen-btn");
	const fullscreenHint = document.getElementById("fullscreen-hint");
	const orientationBanner = document.getElementById("orientation-banner");
	const orientationTitle = document.getElementById("orientation-title");
	const orientationText = document.getElementById("orientation-text");

	if (playBtn) {
		playBtn.setAttribute("href", GAME_PLAY_URL);
	}

	function isPortrait() {
		if (window.matchMedia) {
			return window.matchMedia("(orientation: portrait)").matches;
		}
		return window.innerHeight > window.innerWidth;
	}

	function updateOrientationNotice() {
		if (!orientationBanner || !orientationTitle || !orientationText) {
			return;
		}
		const portrait = isPortrait();
		orientationBanner.classList.toggle("is-portrait", portrait);
		if (portrait) {
			orientationTitle.textContent = "Girá tu teléfono a horizontal";
			orientationText.textContent = "Estás en modo vertical. Giralo a horizontal (landscape) para jugar cómodo en la mesa 1280×720.";
		} else {
			orientationTitle.textContent = "Orientación lista para jugar";
			orientationText.textContent = "En celular, mantené la pantalla en horizontal (landscape) para ver todas las cartas y botones.";
		}
	}

	updateOrientationNotice();
	window.addEventListener("resize", updateOrientationNotice);
	window.addEventListener("orientationchange", updateOrientationNotice);

	function isIOS() {
		return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
			(navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
	}

	function getFullscreenElement() {
		return document.fullscreenElement || document.webkitFullscreenElement || null;
	}

	function showHint(msg) {
		if (!fullscreenHint) {
			return;
		}
		fullscreenHint.textContent = msg;
		fullscreenHint.hidden = false;
	}

	function updateFullscreenLabel() {
		if (!fullscreenBtn) {
			return;
		}
		fullscreenBtn.textContent = getFullscreenElement()
			? "Salir de pantalla completa"
			: "Pantalla completa";
	}

	if (fullscreenBtn) {
		const rootEl = document.documentElement;
		const supportsFs = Boolean(
			(document.fullscreenEnabled || document.webkitFullscreenEnabled) &&
			(rootEl.requestFullscreen || rootEl.webkitRequestFullscreen)
		);

		if (!supportsFs || isIOS()) {
			fullscreenBtn.addEventListener("click", function () {
				showHint("En iPhone/Safari el modo pantalla completa puede estar restringido por el navegador. Girá a horizontal o usá Compartir → Agregar a inicio.");
			});
		} else {
			fullscreenBtn.addEventListener("click", async function () {
				try {
					if (getFullscreenElement()) {
						const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
						if (exitFn) {
							await exitFn.call(document);
						}
					} else {
						const reqFn = rootEl.requestFullscreen || rootEl.webkitRequestFullscreen;
						if (reqFn) {
							await reqFn.call(rootEl);
						}
					}
				} catch (_err) {
					showHint("Tu navegador bloqueó el modo pantalla completa en esta ventana. Podés jugar igual girando a horizontal.");
				}
				updateFullscreenLabel();
			});

			document.addEventListener("fullscreenchange", updateFullscreenLabel);
			document.addEventListener("webkitfullscreenchange", updateFullscreenLabel);
		}
	}
})();
