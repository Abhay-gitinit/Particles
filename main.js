import * as THREE from "three";
import WindowManager from "./WindowManager.js";

const t = THREE;

let camera, scene, renderer, world;
let pixR = window.devicePixelRatio || 1;

let spheres = [];

let sceneOffsetTarget = { x: 0, y: 0 };
let sceneOffset = { x: 0, y: 0 };

let today = new Date();
today.setHours(0, 0, 0, 0);
today = today.getTime();

let windowManager;
let initialized = false;

function getTime() {
	return (new Date().getTime() - today) / 1000.0;
}

// clear storage option
if (new URLSearchParams(window.location.search).get("clear")) {
	localStorage.clear();
}

document.addEventListener("visibilitychange", () => {
	if (document.visibilityState !== "hidden" && !initialized) init();
});

window.onload = () => {
	if (document.visibilityState !== "hidden") init();
};

function init() {
	initialized = true;

	setTimeout(() => {
		setupScene();
		setupWindowManager();
		resize();
		updateWindowShape(false);
		render();
		window.addEventListener("resize", resize);
	}, 300);
}

// ---------- SCENE ----------
function setupScene() {
	camera = new t.OrthographicCamera(
		0,
		window.innerWidth,
		0,
		window.innerHeight,
		-10000,
		10000
	);

	camera.position.z = 2;

	scene = new t.Scene();
	scene.background = new t.Color(0x000000);
	scene.add(camera);

	renderer = new t.WebGLRenderer({ antialias: true });
	renderer.setPixelRatio(pixR);

	world = new t.Object3D();
	scene.add(world);

	document.body.appendChild(renderer.domElement);
}

// ---------- WINDOW MANAGER ----------
function setupWindowManager() {
	windowManager = new WindowManager();

	windowManager.setWinShapeChangeCallback(updateWindowShape);
	windowManager.setWinChangeCallback(windowsUpdated);

	windowManager.init({});

	windowsUpdated();
}

function windowsUpdated() {
	updateSpheres();
}

// ---------- PARTICLE SPHERES ----------
function updateSpheres() {
	let wins = windowManager.getWindows();

	spheres.forEach(s => world.remove(s));
	spheres = [];

	for (let i = 0; i < wins.length; i++) {
		let win = wins[i];

		let baseColor = new t.Color().setHSL(i * 0.15, 1, 0.6);
		let nextIndex = (i + 1) % wins.length;
		let cloudColor = new t.Color().setHSL(nextIndex * 0.15, 1, 0.6);

		// ---------- INNER SPHERE (SMALLER + LESS) ----------
		let geo = new t.BufferGeometry();
		let count = 400; // 🔥 reduced

		let pos = new Float32Array(count * 3);

		for (let j = 0; j < count; j++) {
			let r = 40; // 🔥 smaller radius
			let theta = Math.random() * Math.PI * 2;
			let phi = Math.acos(Math.random() * 2 - 1);

			pos[j * 3] = r * Math.sin(phi) * Math.cos(theta);
			pos[j * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
			pos[j * 3 + 2] = r * Math.cos(phi);
		}

		geo.setAttribute("position", new t.BufferAttribute(pos, 3));

		let mat = new t.PointsMaterial({
			size: 1.4,
			color: baseColor,
			transparent: true,
			opacity: 0.9,
			depthWrite: false
		});

		let sphere = new t.Points(geo, mat);

		// ---------- OUTER CLOUD ----------
		let cloudGeo = new t.BufferGeometry();
		let cloudCount = 500;

		let cloudPos = new Float32Array(cloudCount * 3);

		for (let j = 0; j < cloudCount; j++) {
			let r = 80;
			let theta = Math.random() * Math.PI * 2;
			let phi = Math.acos(Math.random() * 2 - 1);

			cloudPos[j * 3] = r * Math.sin(phi) * Math.cos(theta);
			cloudPos[j * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
			cloudPos[j * 3 + 2] = r * Math.cos(phi);
		}

		cloudGeo.setAttribute("position", new t.BufferAttribute(cloudPos, 3));

		let cloudMat = new t.PointsMaterial({
			size: 1.2,
			color: cloudColor,
			transparent: true,
			opacity: 0.5,
			depthWrite: false
		});

		let cloud = new t.Points(cloudGeo, cloudMat);

		// ---------- GROUP ----------
		let group = new t.Group();
		group.add(sphere);
		group.add(cloud);

		group.position.x = win.shape.x + win.shape.w * 0.5;
		group.position.y = win.shape.y + win.shape.h * 0.5;

		// 🔥 PHYSICS STATE
		group.userData = {
			velocity: new t.Vector2(0, 0),
			offset: new t.Vector2(0, 0),
			prevPos: new t.Vector2(group.position.x, group.position.y),
			cloud: cloud
		};

		world.add(group);
		spheres.push(group);
	}
}

// ---------- WINDOW OFFSET ----------
function updateWindowShape(easing = true) {
	sceneOffsetTarget = { x: -window.screenX, y: -window.screenY };
	if (!easing) sceneOffset = sceneOffsetTarget;
}

// ---------- RENDER ----------
function render() {
	let time = getTime();

	windowManager.update();

	let falloff = 0.05;

	sceneOffset.x += (sceneOffsetTarget.x - sceneOffset.x) * falloff;
	sceneOffset.y += (sceneOffsetTarget.y - sceneOffset.y) * falloff;

	world.position.x = sceneOffset.x;
	world.position.y = sceneOffset.y;

	let wins = windowManager.getWindows();

	for (let i = 0; i < spheres.length; i++) {
	let g = spheres[i];
	let win = wins[i];

	let target = new t.Vector2(
		win.shape.x + win.shape.w * 0.5,
		win.shape.y + win.shape.h * 0.5
	);

	// move group smoothly
	g.position.x += (target.x - g.position.x) * 0.05;
	g.position.y += (target.y - g.position.y) * 0.05;

	// ---------- PHYSICS ----------
	let data = g.userData;

	let currentPos = new t.Vector2(g.position.x, g.position.y);
	let velocity = currentPos.clone().sub(data.prevPos);

	data.prevPos.copy(currentPos);

	// apply opposite force (inertia)
	data.velocity.x += -velocity.x * 0.2;
	data.velocity.y += -velocity.y * 0.2;

	// spring back to center
	data.velocity.x += -data.offset.x * 0.05;
	data.velocity.y += -data.offset.y * 0.05;

	// damping (friction)
	data.velocity.multiplyScalar(0.85);

	// update offset
	data.offset.add(data.velocity);

	// apply to cloud only
	data.cloud.position.x = data.offset.x;
	data.cloud.position.y = data.offset.y;

	// rotation (subtle)
	g.rotation.y = time * 0.2;
	g.rotation.x = time * 0.1;
}

	renderer.render(scene, camera);
	requestAnimationFrame(render);
}

// ---------- RESIZE ----------
function resize() {
	let width = window.innerWidth;
	let height = window.innerHeight;

	camera = new t.OrthographicCamera(0, width, 0, height, -10000, 10000);
	camera.updateProjectionMatrix();

	renderer.setSize(width, height);
}