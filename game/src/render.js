// Canvas renderer for Frostfern Vale: the valley, its ponds and pines,
// Wren the shore-keeper, the Gloomfangs, and a HUD in the same colours.

import { VIEW_WIDTH, VIEW_HEIGHT, WORLD_WIDTH, WORLD_HEIGHT, RECIPES } from './config.js';
import { darknessAt } from './game.js';
import { NODE_TREE, NODE_ROCK, NODE_BERRY, NODE_REED } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function cameraFor(state) {
    return {
      x: clamp(state.player.x - VIEW_WIDTH / 2, 0, WORLD_WIDTH - VIEW_WIDTH),
      y: clamp(state.player.y - VIEW_HEIGHT / 2, 0, WORLD_HEIGHT - VIEW_HEIGHT),
    };
  }

  function drawWorld(state, world, cam, t) {
    const dark = darknessAt(state.cycle);
    // Grass base with soft patchwork.
    ctx.fillStyle = '#4d7c43';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    for (let i = 0; i < world.decorations.length; i += 3) {
      const d = world.decorations[i];
      const sx = d.x - cam.x; const sy = d.y - cam.y;
      if (sx < -30 || sy < -30 || sx > VIEW_WIDTH + 30 || sy > VIEW_HEIGHT + 30) continue;
      ctx.fillStyle = i % 2 ? '#527f47' : '#48753f';
      ctx.fillRect(sx - 26, sy - 14, 52, 28);
    }
    // Ponds.
    for (const pond of world.ponds) {
      ctx.fillStyle = '#3f7f9e';
      ctx.beginPath(); ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx, pond.ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#55a3c4';
      ctx.beginPath(); ctx.ellipse(pond.x - cam.x - 14, pond.y - cam.y - 10, pond.rx * 0.82, pond.ry * 0.78, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Decorations.
    for (const d of world.decorations) {
      const sx = d.x - cam.x; const sy = d.y - cam.y;
      if (sx < -20 || sy < -20 || sx > VIEW_WIDTH + 20 || sy > VIEW_HEIGHT + 20) continue;
      if (d.kind === 'fern') { ctx.fillStyle = '#3c6b34'; ctx.beginPath(); ctx.arc(sx, sy, 9 * d.scale, 0, Math.PI * 2); ctx.fill(); }
      else if (d.kind === 'flower') { ctx.fillStyle = d.hue % 2 ? '#ffd166' : '#ff8fab'; ctx.beginPath(); ctx.arc(sx, sy, 4 * d.scale, 0, Math.PI * 2); ctx.fill(); }
      else if (d.kind === 'mushroom') { ctx.fillStyle = '#e4572e'; ctx.beginPath(); ctx.arc(sx, sy - 3, 6 * d.scale, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#f6e8d8'; ctx.fillRect(sx - 2, sy - 3, 4, 6); }
      else if (d.kind === 'pebble') { ctx.fillStyle = '#8a8f7a'; ctx.beginPath(); ctx.arc(sx, sy, 4 * d.scale, 0, Math.PI * 2); ctx.fill(); }
      else { ctx.strokeStyle = '#5d9151'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 3, sy - 9 * d.scale); ctx.moveTo(sx + 3, sy); ctx.lineTo(sx + 5, sy - 8 * d.scale); ctx.stroke(); }
    }
    // Resource nodes, sorted by y with buildings and creatures later.
    const drawables = [];
    for (const node of world.nodes) drawables.push({ y: node.y, kind: 'node', ref: node });
    for (const d of state.drift) drawables.push({ y: d.y, kind: 'drift', ref: d });
    for (const b of state.buildings) drawables.push({ y: b.y, kind: 'building', ref: b });
    for (const beast of state.beasts) drawables.push({ y: beast.y, kind: 'beast', ref: beast });
    drawables.push({ y: state.player.y, kind: 'player', ref: state.player });
    drawables.sort((a, b) => a.y - b.y);
    for (const item of drawables) {
      if (item.kind === 'node') drawNode(item.ref, cam, t);
      else if (item.kind === 'drift') drawDrift(item.ref, cam, t);
      else if (item.kind === 'building') drawBuilding(item.ref, cam, t, dark);
      else if (item.kind === 'beast') drawBeast(item.ref, cam, t);
      else drawPlayer(item.ref, cam, t, state);
    }
    // Night overlay + light pools.
    if (dark > 0.02) {
      ctx.fillStyle = `rgba(10, 14, 46, ${0.58 * dark})`;
      ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
      const glow = (x, y, r, alpha) => {
        const g = ctx.createRadialGradient(x, y, 8, x, y, r);
        g.addColorStop(0, `rgba(255, 190, 90, ${alpha})`);
        g.addColorStop(1, 'rgba(255, 190, 90, 0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      };
      for (const b of state.buildings) {
        if (b.kind === 'campfire') glow(b.x - cam.x, b.y - cam.y, 165, 0.5 * dark + 0.18);
        if (b.kind === 'torch') glow(b.x - cam.x, b.y - cam.y, 112, 0.42 * dark + 0.12);
      }
      glow(state.player.x - cam.x, state.player.y - cam.y, 92, 0.16 * dark);
    }
    // Rain.
    if (state.rain > 0.05) {
      ctx.strokeStyle = `rgba(190, 220, 255, ${0.5 * state.rain})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 70; i += 1) {
        const rx = ((i * 173 + t * 620) % (VIEW_WIDTH + 80)) - 40;
        const ry = ((i * 251 + t * 880) % (VIEW_HEIGHT + 60)) - 30;
        ctx.moveTo(rx, ry); ctx.lineTo(rx - 6, ry + 16);
      }
      ctx.stroke();
    }
    // Floaters.
    ctx.textAlign = 'center'; ctx.font = 'bold 17px system-ui, sans-serif';
    for (const f of state.floaters) {
      ctx.globalAlpha = clamp(f.life, 0, 1);
      ctx.fillStyle = f.colour;
      ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawNode(node, cam, t) {
    const x = node.x - cam.x; const y = node.y - cam.y;
    if (x < -70 || y < -90 || x > VIEW_WIDTH + 70 || y > VIEW_HEIGHT + 70) return;
    const sway = Math.sin(t * 1.6 + node.wobble) * 2.2;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(x, y + 8, 24 * node.scale, 8, 0, 0, Math.PI * 2); ctx.fill();
    if (node.depleted) {
      ctx.fillStyle = '#7a6a53'; ctx.fillRect(x - 9, y - 4, 18, 10);
      ctx.fillStyle = '#9b8b6d'; ctx.beginPath(); ctx.ellipse(x, y - 5, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (node.kind === NODE_TREE) {
      ctx.fillStyle = '#6d4c2f'; ctx.fillRect(x - 5, y - 18, 10, 26);
      ctx.fillStyle = '#2e5d33';
      ctx.beginPath(); ctx.moveTo(x + sway, y - 78 * node.scale); ctx.lineTo(x - 30 * node.scale, y - 16); ctx.lineTo(x + 30 * node.scale, y - 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#38703d';
      ctx.beginPath(); ctx.moveTo(x + sway * 0.6, y - 58 * node.scale); ctx.lineTo(x - 22 * node.scale, y - 12); ctx.lineTo(x + 22 * node.scale, y - 12); ctx.closePath(); ctx.fill();
    } else if (node.kind === NODE_ROCK) {
      ctx.fillStyle = '#8d9299'; ctx.beginPath(); ctx.moveTo(x - 26, y + 6); ctx.lineTo(x - 14, y - 20); ctx.lineTo(x + 8, y - 28); ctx.lineTo(x + 27, y - 4); ctx.lineTo(x + 20, y + 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a9adb3'; ctx.beginPath(); ctx.moveTo(x - 12, y - 18); ctx.lineTo(x + 7, y - 26); ctx.lineTo(x + 16, y - 8); ctx.lineTo(x - 2, y - 6); ctx.closePath(); ctx.fill();
    } else if (node.kind === NODE_BERRY) {
      ctx.fillStyle = '#356b35'; ctx.beginPath(); ctx.arc(x, y - 12, 25 * node.scale, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2b5a2d'; ctx.beginPath(); ctx.arc(x - 15, y - 6, 16, 0, Math.PI * 2); ctx.arc(x + 16, y - 7, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e63b5e';
      for (const [bx, by] of [[-13, -18], [4, -26], [15, -10], [-4, -8], [9, -17]]) { ctx.beginPath(); ctx.arc(x + bx, y + by, 4.4, 0, Math.PI * 2); ctx.fill(); }
    } else if (node.kind === NODE_REED) {
      ctx.strokeStyle = '#7a9a3d'; ctx.lineWidth = 4;
      for (const off of [-14, -6, 2, 10, 17]) { ctx.beginPath(); ctx.moveTo(x + off, y + 7); ctx.quadraticCurveTo(x + off + sway, y - 16, x + off + sway * 1.6, y - 34 - Math.abs(off)); ctx.stroke(); }
      ctx.fillStyle = '#b5894a';
      for (const off of [-6, 10]) { ctx.beginPath(); ctx.ellipse(x + off + sway * 1.6, y - 40 - Math.abs(off), 4, 10, 0, 0, Math.PI * 2); ctx.fill(); }
    }
  }

  function drawDrift(d, cam, t) {
    const x = d.x - cam.x; const y = d.y - cam.y;
    if (x < -60 || y < -60 || x > VIEW_WIDTH + 60 || y > VIEW_HEIGHT + 60) return;
    const bob = Math.sin(t * 2 + d.wobble) * 1.6;
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(x, y + 9, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (d.kind === 'crate') {
      ctx.fillStyle = '#9a743f'; ctx.fillRect(x - 17, y - 16 + bob, 34, 26);
      ctx.fillStyle = '#b5894a'; ctx.fillRect(x - 17, y - 16 + bob, 34, 8);
      ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 3; ctx.strokeRect(x - 17, y - 16 + bob, 34, 26);
      ctx.beginPath(); ctx.moveTo(x - 17, y - 16 + bob); ctx.lineTo(x + 17, y + 10 + bob); ctx.moveTo(x + 17, y - 16 + bob); ctx.lineTo(x - 17, y + 10 + bob); ctx.stroke();
    } else if (d.kind === 'barrel') {
      ctx.fillStyle = '#7d5a33'; ctx.beginPath(); ctx.ellipse(x, y - 2 + bob, 15, 19, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#96703f'; ctx.beginPath(); ctx.ellipse(x, y - 4 + bob, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#4c3a22'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - 14, y - 12 + bob); ctx.lineTo(x + 14, y - 12 + bob); ctx.moveTo(x - 15, y + 6 + bob); ctx.lineTo(x + 15, y + 6 + bob); ctx.stroke();
    } else {
      ctx.save(); ctx.translate(x, y - 4 + bob); ctx.rotate(0.5 + Math.sin(d.wobble) * 0.2);
      ctx.fillStyle = '#3f8f7a'; ctx.fillRect(-6, -14, 12, 26);
      ctx.fillStyle = '#55b394'; ctx.fillRect(-6, -14, 5, 26);
      ctx.fillStyle = '#c9a86a'; ctx.fillRect(-3, -19, 6, 6);
      ctx.restore();
    }
    // A small glint so the eye catches it on the shore.
    const glint = 0.5 + 0.5 * Math.sin(t * 3 + d.wobble * 2);
    ctx.fillStyle = `rgba(255, 246, 190, ${0.35 + 0.4 * glint})`;
    ctx.beginPath(); ctx.arc(x + 12, y - 20 + bob, 3, 0, Math.PI * 2); ctx.fill();
  }

  function drawBuilding(b, cam, t) {
    const x = b.x - cam.x; const y = b.y - cam.y;
    if (x < -90 || y < -90 || x > VIEW_WIDTH + 90 || y > VIEW_HEIGHT + 90) return;
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(x, y + 10, 30, 9, 0, 0, Math.PI * 2); ctx.fill();
    if (b.kind === 'campfire') {
      ctx.fillStyle = '#8d9299'; for (const [ox, oy] of [[-18, 6], [0, 11], [18, 6], [-9, -3], [11, -2]]) { ctx.beginPath(); ctx.arc(x + ox, y + oy, 7, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x - 15, y + 8); ctx.lineTo(x + 14, y - 2); ctx.moveTo(x + 15, y + 8); ctx.lineTo(x - 13, y - 3); ctx.stroke();
      const fl = 1 + Math.sin(t * 11 + b.flicker) * 0.16;
      ctx.fillStyle = '#ff7b2f'; ctx.beginPath(); ctx.moveTo(x, y - 30 * fl); ctx.quadraticCurveTo(x + 13, y - 6, x + 7, y + 4); ctx.quadraticCurveTo(x, y + 9, x - 7, y + 4); ctx.quadraticCurveTo(x - 13, y - 6, x, y - 30 * fl); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(x, y - 19 * fl); ctx.quadraticCurveTo(x + 8, y - 4, x, y + 5); ctx.quadraticCurveTo(x - 8, y - 4, x, y - 19 * fl); ctx.fill();
    } else if (b.kind === 'shelter') {
      ctx.fillStyle = '#8a6844'; ctx.beginPath(); ctx.moveTo(x - 38, y + 10); ctx.lineTo(x, y - 38); ctx.lineTo(x + 38, y + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a37c50'; ctx.beginPath(); ctx.moveTo(x - 38, y + 10); ctx.lineTo(x, y - 38); ctx.lineTo(x + 10, y + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4a3520'; ctx.beginPath(); ctx.moveTo(x - 9, y + 10); ctx.lineTo(x + 2, y - 14); ctx.lineTo(x + 13, y + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d9c27a'; ctx.fillRect(x - 30, y + 6, 18, 6);
    } else if (b.kind === 'fence') {
      ctx.fillStyle = '#7d5a36';
      for (const off of [-22, -8, 7, 21]) { ctx.beginPath(); ctx.moveTo(x + off - 6, y + 10); ctx.lineTo(x + off - 6, y - 22); ctx.lineTo(x + off, y - 29); ctx.lineTo(x + off + 6, y - 22); ctx.lineTo(x + off + 6, y + 10); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#966f42'; ctx.fillRect(x - 29, y - 16, 58, 7); ctx.fillRect(x - 29, y + 1, 58, 7);
      if (b.health < 90) { ctx.fillStyle = '#2b1c10'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText(`${Math.max(0, Math.ceil(b.health))}`, x, y - 36); }
    } else if (b.kind === 'torch') {
      ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.lineTo(x, y - 24); ctx.stroke();
      const fl = 1 + Math.sin(t * 13 + b.flicker) * 0.15;
      ctx.fillStyle = '#ff8c3a'; ctx.beginPath(); ctx.arc(x, y - 31, 10 * fl, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(x, y - 31, 5.5 * fl, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawBeast(beast, cam, t) {
    const x = beast.x - cam.x; const y = beast.y - cam.y;
    if (x < -70 || y < -70 || x > VIEW_WIDTH + 70 || y > VIEW_HEIGHT + 70) return;
    const s = beast.brute ? 1.45 : 1;
    const bob = Math.sin(beast.wobble) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(x, y + 12 * s, 25 * s, 8 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = beast.flash > 0 ? '#d8d2ff' : '#2e2a3d';
    ctx.beginPath(); ctx.ellipse(x, y + bob, 25 * s, 16 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 20 * s, y - 6 * s + bob, 12 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 12 * s, y - 15 * s); ctx.lineTo(x + 16 * s, y - 27 * s); ctx.lineTo(x + 21 * s, y - 15 * s); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 23 * s, y - 15 * s); ctx.lineTo(x + 28 * s, y - 27 * s); ctx.lineTo(x + 32 * s, y - 14 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = beast.flash > 0 ? '#d8d2ff' : '#2e2a3d'; ctx.lineWidth = 6 * s; ctx.beginPath(); ctx.moveTo(x - 23 * s, y + bob); ctx.quadraticCurveTo(x - 36 * s, y - 8 * s + bob, x - 31 * s, y - 18 * s); ctx.stroke();
    ctx.fillStyle = '#ff3b30'; ctx.beginPath(); ctx.arc(x + 23 * s, y - 8 * s + bob, 2.8 * s, 0, Math.PI * 2); ctx.arc(x + 29 * s, y - 8 * s + bob, 2.8 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x + 26 * s, y + 1 * s); ctx.lineTo(x + 29 * s, y + 6 * s); ctx.lineTo(x + 31 * s, y + 0); ctx.closePath(); ctx.fill();
    // Health pip.
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x - 22 * s, y - 34 * s, 44 * s, 6);
    ctx.fillStyle = '#ff5a4e'; ctx.fillRect(x - 22 * s, y - 34 * s, 44 * s * clamp(beast.health / beast.maxHealth, 0, 1), 6);
    if (beast.brute) { ctx.fillStyle = '#ffd23f'; ctx.font = `bold ${Math.round(12 * s)}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('BRUTE', x, y - 40 * s); }
  }

  function drawPlayer(p, cam, t, state) {
    const x = p.x - cam.x; const y = p.y - cam.y;
    const walk = (Math.abs(p.vx) + Math.abs(p.vy)) > 0.1 ? Math.sin(t * 12) * 2 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x, y + 15, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
    // Legs and coat — Wren wears a rust-red coat and a cream scarf.
    ctx.fillStyle = '#4b3a2a'; ctx.fillRect(x - 10, y + 6 + Math.max(0, walk), 8, 12); ctx.fillRect(x + 3, y + 6 + Math.max(0, -walk), 8, 12);
    ctx.fillStyle = p.hurtTimer > 0 ? '#ff8a7a' : '#c14e36';
    roundRect(ctx, x - 14, y - 12, 28, 23, 8); ctx.fill();
    ctx.fillStyle = '#f2d492'; ctx.fillRect(x - 13, y - 14, 26, 7);
    ctx.fillStyle = '#f2c29b'; ctx.beginPath(); ctx.arc(x, y - 23, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5b3a22'; ctx.beginPath(); ctx.arc(x, y - 27, 11, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillRect(x - 11, y - 28, 22, 5);
    ctx.fillStyle = '#20301f'; ctx.beginPath(); ctx.arc(x - 4, y - 23, 1.7, 0, Math.PI * 2); ctx.arc(x + 4, y - 23, 1.7, 0, Math.PI * 2); ctx.fill();
    // Axe swing.
    if (p.swingAnim > 0) {
      const a = Math.atan2(p.faceY, p.faceX) + (0.22 - p.swingAnim) * 7 - 1.1;
      ctx.strokeStyle = '#8a6844'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x + Math.cos(a) * 34, y - 4 + Math.sin(a) * 34); ctx.stroke();
      ctx.fillStyle = '#cfd6dd'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 37, y - 4 + Math.sin(a) * 37, 7, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = '#8a6844'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 12, y - 2); ctx.lineTo(x + 21, y + 10); ctx.stroke();
    }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('WREN', x, y - 42);
    if (state.messageTimer > 0) { /* message drawn in HUD */ }
  }

  function bar(x, y, w, h, frac, fill, label, value) {
    ctx.fillStyle = 'rgba(12,18,12,0.78)'; roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 7); ctx.fill();
    ctx.fillStyle = '#3a3f3a'; roundRect(ctx, x, y, w, h, 4); ctx.fill();
    ctx.fillStyle = fill; if (frac > 0.01) { roundRect(ctx, x, y, w * clamp(frac, 0, 1), h, 4); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(`${label} ${Math.ceil(value)}`, x + 7, y + h - 4);
  }

  function drawHUD(state, game) {
    const p = state.player;
    bar(18, 16, 228, 20, p.health / 100, p.health < 30 ? '#e63946' : '#57cc5e', 'HEALTH', p.health);
    bar(18, 46, 228, 20, p.hunger / 100, p.hunger < 30 ? '#e67e22' : '#ffb703', 'HUNGER', p.hunger);
    // Day / phase clock.
    ctx.fillStyle = 'rgba(12,18,12,0.78)'; roundRect(ctx, 1012, 13, 250, 62, 10); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 19px system-ui'; ctx.textAlign = 'center';
    const phaseLabel = { day: 'DAY', dusk: 'DUSK', night: 'NIGHT', dawn: 'DAWN' }[state.phase];
    ctx.fillText(`Day ${state.day} — ${phaseLabel}`, 1137, 38);
    ctx.font = '13px system-ui'; ctx.fillStyle = '#dfe8d8';
    const sunX = 1032 + state.cycle * 210;
    ctx.fillText(state.weather === 'rain' ? 'Weather: rain' : 'Weather: clear', 1137, 60);
    ctx.fillStyle = state.phase === 'night' ? '#cdd7ff' : '#ffd23f';
    ctx.beginPath(); ctx.arc(sunX, 68, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8fa58a'; ctx.beginPath(); ctx.moveTo(1032, 68); ctx.lineTo(1242, 68); ctx.stroke();
    // Inventory.
    ctx.fillStyle = 'rgba(12,18,12,0.78)'; roundRect(ctx, 18, 592, 520, 108, 12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'left';
    ctx.fillText('INVENTORY  (gather with E)', 32, 616);
    const slots = [['wood', '#b08954', 'Wood'], ['stone', '#a9adb3', 'Stone'], ['berry', '#e63b5e', 'Berry'], ['fiber', '#a9c46a', 'Fiber'], ['meal', '#ffb703', 'Stew']];
    slots.forEach(([key, colour, label], i) => {
      const sx = 32 + i * 100;
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; roundRect(ctx, sx, 626, 88, 58, 9); ctx.fill();
      ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(sx + 18, 648, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 20px system-ui'; ctx.fillText(String(state.inventory[key]), sx + 36, 656);
      ctx.font = '12px system-ui'; ctx.fillStyle = '#dfe8d8'; ctx.fillText(label, sx + 10, 676);
    });
    // Build menu.
    ctx.fillStyle = 'rgba(12,18,12,0.78)'; roundRect(ctx, 742, 512, 520, 188, 12); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'left';
    ctx.fillText('BUILD & COOK  (keys 1–5)', 756, 536);
    ctx.font = '13.5px system-ui';
    RECIPES.forEach((r, i) => {
      const afford = game ? game.canAfford(r.cost) : true;
      ctx.fillStyle = afford ? '#ffffff' : '#9aa39a';
      const cost = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
      ctx.fillText(`${r.key}. ${r.label} — ${cost}${afford ? '' : '  (not enough)'}`, 756, 560 + i * 26);
    });
    // Objective / message + tallies.
    ctx.fillStyle = 'rgba(12,18,12,0.72)'; roundRect(ctx, 330, 13, 650, 54, 10); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14.5px system-ui'; ctx.textAlign = 'center';
    const msg = state.messageTimer > 0 ? state.message : `Gathered ${state.gatheredTotal} · Built ${state.builtTotal} · Gloomfangs felled ${state.kills} · Score ${state.score}`;
    wrapText(msg, 655, 34, 620, 18);
    ctx.font = '12.5px system-ui'; ctx.fillStyle = '#cfe3c2';
    ctx.fillText(`Gathered ${state.gatheredTotal}   ·   Built ${state.builtTotal}   ·   Felled ${state.kills}   ·   Score ${state.score}   ·   WASD move · E gather · Space swing · Q eat`, 655, 58);
    // Threat banner at night.
    if ((state.phase === 'night' || state.phase === 'dusk') && state.beasts.length) {
      ctx.fillStyle = 'rgba(120,10,20,0.82)'; roundRect(ctx, 478, 76, 324, 30, 8); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui';
      ctx.fillText(`⚠  ${state.beasts.length} GLOOMFANG${state.beasts.length > 1 ? 'S' : ''} ON THE HUNT  ⚠`, 640, 97);
    }
  }

  function wrapText(text, x, y, maxW, lineH) {
    const words = String(text).split(' ');
    let line = ''; let yy = y;
    for (const w of words) {
      if (ctx.measureText(`${line} ${w}`).width > maxW && line) { ctx.fillText(line, x, yy); line = w; yy += lineH; }
      else line = line ? `${line} ${w}` : w;
    }
    if (line) ctx.fillText(line, x, yy);
  }

  function overlay(state, screen, best) {
    if (screen === SCREEN_PLAY) return;
    ctx.fillStyle = screen === SCREEN_TITLE ? 'rgba(8,18,10,0.62)' : 'rgba(8,10,18,0.66)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 62px system-ui'; ctx.fillText('FROSTFERN VALE', 640, 218);
      ctx.fillStyle = '#fff'; ctx.font = '24px system-ui';
      ctx.fillText('Survive the valley. Gather by day — build, eat, and hold the dark off by night.', 640, 268);
      ctx.font = '19px system-ui'; ctx.fillStyle = '#dfe8d8';
      ctx.fillText('WASD / arrows: move      E: gather      Space / click: swing your axe', 640, 330);
      ctx.fillText('1 Campfire · 2 Shelter · 3 Fence · 4 Torch · 5 Cook stew      Q: eat      P: pause', 640, 362);
      ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 22px system-ui';
      ctx.fillText('Press Space or E to begin Day 1', 640, 424);
      if (best > 0) { ctx.fillStyle = '#fff'; ctx.font = '17px system-ui'; ctx.fillText(`Best: survived ${best} day${best === 1 ? '' : 's'}`, 640, 462); }
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = '#fff'; ctx.font = 'bold 44px system-ui'; ctx.fillText('PAUSED', 640, 330);
      ctx.font = '19px system-ui'; ctx.fillText('Press P or Space to keep surviving.', 640, 372);
    } else if (screen === SCREEN_OVER) {
      ctx.fillStyle = '#ff9e9e'; ctx.font = 'bold 54px system-ui'; ctx.fillText('THE VALE CLAIMS WREN', 640, 250);
      ctx.fillStyle = '#fff'; ctx.font = '22px system-ui';
      ctx.fillText(`You survived ${state.survivedDays} full day${state.survivedDays === 1 ? '' : 's'} — reaching Day ${state.day}.`, 640, 306);
      ctx.fillText(`Gathered ${state.gatheredTotal} · Built ${state.builtTotal} · Gloomfangs felled ${state.kills} · Final score ${state.score}`, 640, 342);
      ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 21px system-ui';
      ctx.fillText('Press Space or E to try a new valley', 640, 404);
    }
  }

  return {
    draw(state, world, screen, best, game, t) {
      const cam = cameraFor(state);
      drawWorld(state, world, cam, t || 0);
      drawHUD(state, game);
      overlay(state, screen, best);
    },
  };
}
