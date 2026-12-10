// Cambiá esta constante si alojás el build web de Godot en otra ruta o subcarpeta.
const GAME_PLAY_URL = "./play/";
const RELEASES_API_URL = "https://api.github.com/repos/muxor755/la-loba-releases/releases/latest";
const RELEASES_LIST_API_URL = "https://api.github.com/repos/muxor755/la-loba-releases/releases?per_page=5";
const RELEASES_FALLBACK_URL = "https://github.com/muxor755/la-loba-releases/releases/latest/download/LaLoba.apk";
const FEEDBACK_ENDPOINT = "https://script.google.com/macros/s/AKfycbzdyZw5J2zeke4hd7R4fKr62NdQS_F41BXMTpbSTJPDgHmNshFcx3fP8QajkqknPcNp/exec";
const MAX_FEEDBACK_CHARS = 500;
const FEEDBACK_COOLDOWN_MS = 30000;

(function () {
	const playBtn = document.getElementById("play-btn");
	const fullscreenBtn = document.getElementById("fullscreen-btn");
	const fullscreenHint = document.getElementById("fullscreen-hint");
	const orientationBanner = document.getElementById("orientation-banner");
	const orientationTitle = document.getElementById("orientation-title");
	const orientationText = document.getElementById("orientation-text");
	const apkDownloadBtn = document.getElementById("apk-download-btn");

	const feedbackBtn = document.getElementById("feedback-btn");
	const feedbackModal = document.getElementById("feedback-modal");
	const fbCloseBtn = document.getElementById("fb-close-btn");
	const fbCancelBtn = document.getElementById("fb-cancel-btn");
	const fbForm = document.getElementById("feedback-form");
	const fbCategory = document.getElementById("fb-category");
	const fbPlayer = document.getElementById("fb-player");
	const fbMessage = document.getElementById("fb-message");
	const fbCounter = document.getElementById("fb-counter");
	const fbStatus = document.getElementById("fb-status");
	const fbSubmitBtn = document.getElementById("fb-submit-btn");

	let detectedVersion = "Web Portal";
	let isSendingFeedback = false;
	let lastSentAt = 0;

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

	function summarizePlatform() {
		const ua = navigator.userAgent || "";
		let os = "Desktop";
		if (/Android/i.test(ua)) {
			os = "Android";
		} else if (isIOS()) {
			os = "iOS";
		} else if (/Windows/i.test(ua)) {
			os = "Windows";
		} else if (/Mac OS X|Macintosh/i.test(ua)) {
			os = "macOS";
		} else if (/Linux/i.test(ua)) {
			os = "Linux";
		}
		let browser = "Browser";
		if (/Edg\//i.test(ua)) {
			browser = "Edge";
		} else if (/Chrome|CriOS/i.test(ua)) {
			browser = "Chrome";
		} else if (/Firefox|FxiOS/i.test(ua)) {
			browser = "Firefox";
		} else if (/Safari/i.test(ua)) {
			browser = "Safari";
		}
		return "Web (" + os + " / " + browser + ")";
	}

	function findApkAsset(releaseObj) {
		if (!releaseObj || !Array.isArray(releaseObj.assets)) {
			return null;
		}
		return releaseObj.assets.find(function (a) {
			return a && typeof a.name === "string" && a.name.toLowerCase().endsWith(".apk") && a.browser_download_url;
		}) || null;
	}

	async function loadLatestReleaseApk() {
		if (apkDownloadBtn) {
			apkDownloadBtn.setAttribute("href", RELEASES_FALLBACK_URL);
			apkDownloadBtn.setAttribute("download", "LaLoba.apk");
		}
		try {
			let selectedRelease = null;
			let apkAsset = null;

			const res = await fetch(RELEASES_API_URL, {
				headers: { Accept: "application/vnd.github+json" },
			});
			if (res.ok) {
				const latestData = await res.json();
				const found = findApkAsset(latestData);
				if (found) {
					selectedRelease = latestData;
					apkAsset = found;
				}
			}

			if (!apkAsset) {
				const listRes = await fetch(RELEASES_LIST_API_URL, {
					headers: { Accept: "application/vnd.github+json" },
				});
				if (listRes.ok) {
					const listData = await listRes.json();
					if (Array.isArray(listData)) {
						for (let i = 0; i < listData.length; i++) {
							const rel = listData[i];
							if (!rel || rel.draft) {
								continue;
							}
							const found = findApkAsset(rel);
							if (found) {
								selectedRelease = rel;
								apkAsset = found;
								break;
							}
						}
					}
				}
			}

			if (selectedRelease && apkAsset) {
				const rawTag = String(selectedRelease.tag_name || "").trim();
				if (rawTag) {
					detectedVersion = rawTag;
				}
				if (apkDownloadBtn) {
					const verLabel = rawTag ? (rawTag.startsWith("v") ? rawTag : "v" + rawTag) : "";
					apkDownloadBtn.textContent = verLabel ? "Descargar APK (" + verLabel + ")" : "Descargar APK";
					apkDownloadBtn.setAttribute("href", apkAsset.browser_download_url);
					apkDownloadBtn.setAttribute("download", apkAsset.name);
				}
			}
		} catch (_err) {
			// Mantiene el enlace directo de respaldo RELEASES_FALLBACK_URL.
		}
	}

	loadLatestReleaseApk();

	function updateCounter() {
		if (!fbMessage || !fbCounter) {
			return;
		}
		const len = fbMessage.value.length;
		fbCounter.textContent = len + " / " + MAX_FEEDBACK_CHARS;
		fbCounter.classList.toggle("is-limit", len >= MAX_FEEDBACK_CHARS);
	}

	function setFeedbackStatus(msg, stateClass) {
		if (!fbStatus) {
			return;
		}
		fbStatus.textContent = msg;
		fbStatus.classList.remove("is-success", "is-error");
		if (stateClass) {
			fbStatus.classList.add(stateClass);
		}
	}

	function openFeedbackModal() {
		if (!feedbackModal) {
			return;
		}
		setFeedbackStatus("", "");
		updateCounter();
		feedbackModal.hidden = false;
		if (fbMessage) {
			fbMessage.focus();
		}
	}

	function closeFeedbackModal() {
		if (feedbackModal) {
			feedbackModal.hidden = true;
		}
	}

	if (feedbackBtn) {
		feedbackBtn.addEventListener("click", openFeedbackModal);
	}
	if (fbCloseBtn) {
		fbCloseBtn.addEventListener("click", closeFeedbackModal);
	}
	if (fbCancelBtn) {
		fbCancelBtn.addEventListener("click", closeFeedbackModal);
	}
	if (feedbackModal) {
		feedbackModal.addEventListener("click", function (ev) {
			if (ev.target === feedbackModal) {
				closeFeedbackModal();
			}
		});
		document.addEventListener("keydown", function (ev) {
			if (ev.key === "Escape" && !feedbackModal.hidden) {
				closeFeedbackModal();
			}
		});
	}
	if (fbMessage) {
		fbMessage.addEventListener("input", updateCounter);
	}

	if (fbForm) {
		fbForm.addEventListener("submit", async function (ev) {
			ev.preventDefault();
			if (isSendingFeedback) {
				return;
			}
			const elapsed = Date.now() - lastSentAt;
			if (lastSentAt > 0 && elapsed < FEEDBACK_COOLDOWN_MS) {
				const remSec = Math.ceil((FEEDBACK_COOLDOWN_MS - elapsed) / 1000);
				setFeedbackStatus("Esperá " + remSec + "s antes de enviar otro feedback.", "is-error");
				return;
			}
			const msg = fbMessage ? fbMessage.value.trim() : "";
			if (!msg) {
				setFeedbackStatus("Escribí un mensaje antes de enviar.", "is-error");
				if (fbMessage) {
					fbMessage.focus();
				}
				return;
			}

			isSendingFeedback = true;
			if (fbSubmitBtn) {
				fbSubmitBtn.disabled = true;
				fbSubmitBtn.textContent = "Enviando...";
			}
			setFeedbackStatus("Enviando...", "");

			const payload = {
				version: detectedVersion || "Web Portal",
				platform: summarizePlatform(),
				resolution: window.innerWidth + "x" + window.innerHeight,
				hud_scale: "-",
				locale: navigator.language || "es",
				mode: "Portal Web",
				scene: "LandingPage",
				category: fbCategory ? fbCategory.value : "Otro",
				player: fbPlayer && fbPlayer.value.trim() ? fbPlayer.value.trim() : "Visitante Web",
				message: msg.slice(0, MAX_FEEDBACK_CHARS),
			};

			try {
				const res = await fetch(FEEDBACK_ENDPOINT, {
					method: "POST",
					headers: { "Content-Type": "text/plain;charset=utf-8" },
					body: JSON.stringify(payload),
				});
				if (!res.ok) {
					throw new Error("HTTP " + res.status);
				}
				lastSentAt = Date.now();
				if (fbMessage) {
					fbMessage.value = "";
					updateCounter();
				}
				setFeedbackStatus("¡Gracias! Feedback enviado.", "is-success");
			} catch (_err) {
				setFeedbackStatus("No se pudo enviar. Verificá tu conexión e intentá nuevamente.", "is-error");
			} finally {
				isSendingFeedback = false;
				if (fbSubmitBtn) {
					fbSubmitBtn.disabled = false;
					fbSubmitBtn.textContent = "Enviar";
				}
			}
		});
	}
})();
