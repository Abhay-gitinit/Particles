class WindowManager {
	#windows;
	#id;
	#winData;
	#winShapeChangeCallback;
	#winChangeCallback;
	#lastUpdateTime = 0;

	constructor() {
		let that = this;

		window.addEventListener("storage", (event) => {
			if (event.key === "windows") {
				let newWindows = JSON.parse(event.newValue) || [];

				that.#windows = newWindows;

				if (that.#winChangeCallback) {
					that.#winChangeCallback();
				}
			}
		});
	}

	init(metaData) {
		const now = Date.now();

		this.#windows = JSON.parse(localStorage.getItem("windows")) || [];

		this.#windows = this.#windows.filter(
			w => w.lastSeen && now - w.lastSeen < 2000
		);

		this.#id = Date.now() + Math.random();

		let shape = this.getWinShape();

		this.#winData = {
			id: this.#id,
			shape,
			metaData,
			lastSeen: now
		};

		this.#windows.push(this.#winData);

		this.updateWindowsLocalStorage();
		this.#lastUpdateTime = now;
	}

	getWinShape() {
		return {
			x: window.screenLeft,
			y: window.screenTop,
			w: window.innerWidth,
			h: window.innerHeight
		};
	}

	updateWindowsLocalStorage() {
		localStorage.setItem("windows", JSON.stringify(this.#windows));
	}

	update() {
		const now = Date.now();
		let winShape = this.getWinShape();

		this.#winData.lastSeen = now;

		let index = this.#windows.findIndex(w => w.id === this.#id);

		if (index !== -1) {
			this.#windows[index].shape = winShape;
			this.#windows[index].lastSeen = now;
		}

		// remove stale
		this.#windows = this.#windows.filter(
			w => now - (w.lastSeen || 0) < 2000
		);

		// 🔥 throttle writes
		if (now - this.#lastUpdateTime > 100) {
			this.updateWindowsLocalStorage();
			this.#lastUpdateTime = now;
		}

		if (this.#winShapeChangeCallback) {
			this.#winShapeChangeCallback();
		}
	}

	setWinShapeChangeCallback(cb) {
		this.#winShapeChangeCallback = cb;
	}

	setWinChangeCallback(cb) {
		this.#winChangeCallback = cb;
	}

	getWindows() {
		return this.#windows;
	}
}

export default WindowManager;