/**
 * Starter entry point. No gameplay yet — only confirms Three.js loads.
 * Astra / later work can replace this with the real game loop.
 */
import * as THREE from "three";

const canvas = document.getElementById("game");
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Expected <canvas id="game">');
}

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
renderer.setClearColor(0x1a1a1a, 1);
renderer.clear();

console.info("[nextbot-game] Three.js ready", THREE.REVISION);
