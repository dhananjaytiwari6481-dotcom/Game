(function () {
      'use strict';

      // ==========================================
      // 1. 4D AUDIO ENGINE
      // ==========================================
      class ZenAudioEngine {
        constructor() {
          this.ctx = null;
          this.muted = false;
          this.ambientGain = null;
          this.rainGain = null;
          this.ambientRunning = false;
          this.pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
          this.noteIdx = 0;
        }

        init() {
          if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            this.ctx = new AudioCtx();
          }
          if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
          if (!this.ambientRunning && this.ctx) this.startAmbient();
        }

        startAmbient() {
          if (!this.ctx || this.ambientRunning) return;
          this.ambientRunning = true;
          const bufferSize = this.ctx.sampleRate * 3;
          const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
          const output = noiseBuffer.getChannelData(0);
          let lastOut = 0;
          for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            output[i] = (lastOut + 0.02 * white) / 1.02;
            lastOut = output[i];
            output[i] *= 2.4;
          }

          const windSrc = this.ctx.createBufferSource();
          windSrc.buffer = noiseBuffer;
          windSrc.loop = true;
          const windFilter = this.ctx.createBiquadFilter();
          windFilter.type = 'lowpass';
          windFilter.frequency.value = 340;
          this.ambientGain = this.ctx.createGain();
          this.ambientGain.gain.value = this.muted ? 0 : 0.04;
          windSrc.connect(windFilter);
          windFilter.connect(this.ambientGain);
          this.ambientGain.connect(this.ctx.destination);
          windSrc.start();

          const rainSrc = this.ctx.createBufferSource();
          rainSrc.buffer = noiseBuffer;
          rainSrc.loop = true;
          const rainFilter = this.ctx.createBiquadFilter();
          rainFilter.type = 'bandpass';
          rainFilter.frequency.value = 1400;
          rainFilter.Q.value = 0.6;
          this.rainGain = this.ctx.createGain();
          this.rainGain.gain.value = 0;
          rainSrc.connect(rainFilter);
          rainFilter.connect(this.rainGain);
          this.rainGain.connect(this.ctx.destination);
          rainSrc.start();
        }

        setRain(isRaining) {
          if (this.rainGain && this.ctx) {
            this.rainGain.gain.setTargetAtTime(this.muted || !isRaining ? 0 : 0.045, this.ctx.currentTime, 0.4);
          }
        }

        setMuted(muted, isRaining) {
          this.muted = muted;
          if (this.ambientGain && this.ctx) {
            this.ambientGain.gain.setTargetAtTime(muted ? 0 : 0.04, this.ctx.currentTime, 0.15);
          }
          this.setRain(isRaining);
        }

        vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

        playFootstep() {
          if (this.muted || !this.ctx) return;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(95 + Math.random() * 25, now);
          osc.frequency.exponentialRampToValueAtTime(45, now + 0.045);
          g.gain.setValueAtTime(0.032, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
          osc.connect(g);
          g.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.055);
        }

        playChop() {
          this.vibrate(18);
          if (this.muted || !this.ctx) return;
          const now = this.ctx.currentTime;
          const woodOsc = this.ctx.createOscillator();
          const woodGain = this.ctx.createGain();
          woodOsc.type = 'triangle';
          woodOsc.frequency.setValueAtTime(195 + Math.random() * 25, now);
          woodOsc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
          woodGain.gain.setValueAtTime(0.24, now);
          woodGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
          woodOsc.connect(woodGain);
          woodGain.connect(this.ctx.destination);
          woodOsc.start(now);
          woodOsc.stop(now + 0.12);

          const freq = this.pentatonic[this.noteIdx % this.pentatonic.length];
          this.noteIdx = (this.noteIdx + 1 + Math.floor(Math.random() * 2)) % this.pentatonic.length;
          const chimeOsc = this.ctx.createOscillator();
          const chimeGain = this.ctx.createGain();
          chimeOsc.type = 'sine';
          chimeOsc.frequency.setValueAtTime(freq, now + 0.01);
          chimeGain.gain.setValueAtTime(0.0001, now);
          chimeGain.gain.linearRampToValueAtTime(0.09, now + 0.025);
          chimeGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.78);
          chimeOsc.connect(chimeGain);
          chimeGain.connect(this.ctx.destination);
          chimeOsc.start(now);
          chimeOsc.stop(now + 0.82);
        }

        playTreeFall() {
          this.vibrate([25, 35, 45]);
          if (this.muted || !this.ctx) return;
          const now = this.ctx.currentTime;
          const len = Math.floor(this.ctx.sampleRate * 0.9);
          const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(1100, now);
          filter.frequency.exponentialRampToValueAtTime(400, now + 0.85);
          const rustleGain = this.ctx.createGain();
          rustleGain.gain.setValueAtTime(0.11, now);
          rustleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
          src.connect(filter);
          filter.connect(rustleGain);
          rustleGain.connect(this.ctx.destination);
          src.start(now);

          [261.63, 329.63, 392.0, 587.33].forEach((f, idx) => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, now + idx * 0.045);
            g.gain.setValueAtTime(0.0001, now + idx * 0.045);
            g.gain.linearRampToValueAtTime(0.065, now + idx * 0.045 + 0.08);
            g.gain.exponentialRampToValueAtTime(0.0005, now + 2.1);
            osc.connect(g);
            g.connect(this.ctx.destination);
            osc.start(now + idx * 0.045);
            osc.stop(now + 2.2);
          });
        }

        playWhistle() {
          this.vibrate([40, 30, 40]);
          if (this.muted || !this.ctx) return;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const lfo = this.ctx.createOscillator();
          const lfoGain = this.ctx.createGain();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(2450, now);
          lfo.frequency.setValueAtTime(32, now);
          lfoGain.gain.setValueAtTime(130, now);
          lfo.connect(lfoGain);
          lfoGain.connect(osc.frequency);
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(0.09, now + 0.04);
          g.gain.setValueAtTime(0.08, now + 0.28);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
          osc.connect(g);
          g.connect(this.ctx.destination);
          lfo.start(now);
          osc.start(now);
          lfo.stop(now + 0.45);
          osc.stop(now + 0.45);
        }

        playPickup() {
          if (this.muted || !this.ctx) return;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(380, now);
          osc.frequency.exponentialRampToValueAtTime(620, now + 0.09);
          g.gain.setValueAtTime(0.08, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
          osc.connect(g);
          g.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.13);
        }

        playCoin() {
          if (this.muted || !this.ctx) return;
          const now = this.ctx.currentTime;
          [880, 1174.66, 1567.98].forEach((f, i) => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, now + i * 0.06);
            g.gain.setValueAtTime(0.075, now + i * 0.06);
            g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.28);
            osc.connect(g);
            g.connect(this.ctx.destination);
            osc.start(now + i * 0.06);
            osc.stop(now + i * 0.06 + 0.3);
          });
        }

        playCaught() {
          this.vibrate([80, 40, 80]);
          if (this.muted || !this.ctx) return;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(220, now);
          osc.frequency.exponentialRampToValueAtTime(110, now + 0.35);
          g.gain.setValueAtTime(0.18, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
          osc.connect(g);
          g.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.4);
        }

        playLevelUp() {
          if (this.muted || !this.ctx) return;
          const now = this.ctx.currentTime;
          [392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, now + i * 0.1);
            g.gain.setValueAtTime(0.001, now + i * 0.1);
            g.gain.linearRampToValueAtTime(0.09, now + i * 0.1 + 0.03);
            g.gain.exponentialRampToValueAtTime(0.0005, now + i * 0.1 + 1.1);
            osc.connect(g);
            g.connect(this.ctx.destination);
            osc.start(now + i * 0.1);
            osc.stop(now + i * 0.1 + 1.2);
          });
        }
      }

      // ==========================================
      // 2. BATTLE ROYALE HERO CATALOGS
      // ==========================================
      const CHARACTERS = [
        { id: 'alok', name: '🔥 स्टॉर्म हीरो (T-Pose)', skin: 0xe8b68c, hair: 0x18181b, spikes: true, longHair: false, scale: 1.05 },
        { id: 'kelly', name: '⚡ केली स्टाइल रेंजर', skin: 0xf2c8a8, hair: 0x3b1f0b, spikes: false, longHair: true, scale: 0.96 },
        { id: 'hayato', name: '⚔️ हयातो वॉरियर', skin: 0xe8bc98, hair: 0x111827, spikes: true, longHair: true, scale: 1.06 }
      ];

      const OUTFITS = [
        { id: 'br_red', name: 'क्रिमसन-ब्लैक जैकेट (नया)', jacket: 0x1c1917, accent: 0x991b1b, neon: 0xfbbf24, pants: 0x334155 },
        { id: 'br_gold', name: 'गोल्डन कोबरा सूट', jacket: 0x1c1917, accent: 0xfbbf24, neon: 0xfde047, pants: 0x0f172a },
        { id: 'br_cyber', name: 'साइबर निऑन बंडल', jacket: 0x0f172a, accent: 0x06b6d4, neon: 0x22d3ee, pants: 0x1e1b4b },
        { id: 'br_forest', name: 'जंगल कमांडो बंडल', jacket: 0x14532d, accent: 0x84cc16, neon: 0x4ade80, pants: 0x1c1917 }
      ];

      const HATS = [
        { id: 'shades', name: '🕶️ कूल सनग्लास', color: 0x06b6d4 },
        { id: 'bandana', name: '🧣 रेड हेडबैंड + ग्लास', color: 0xdc2626 },
        { id: 'cap', name: '🧢 टैक्टिकल कैप', color: 0x1d4ed8 },
        { id: 'straw', name: '👒 लकड़हारा हैट', color: 0xf59e0b }
      ];

      const AXES = [
        { id: 'wood', name: 'लकड़ी की कुल्हाड़ी', icon: '🪓', price: 0, power: 1, cooldown: 0.50, bonusCoins: 0, bladeColor: 0x9ca3af, handleColor: 0x92400e, emissive: 0x000000, desc: 'खुली हुई • 4 वार में पेड़ कटता है' },
        { id: 'iron', name: 'लोहे की कुल्हाड़ी', icon: '⚒️', price: 0, power: 1.5, cooldown: 0.44, bonusCoins: 5, bladeColor: 0x64748b, handleColor: 0x78350f, emissive: 0x111827, desc: 'खुली हुई • 3 वार में पेड़ + ₹5/लट्ठा बोनस' },
        { id: 'silver', name: 'चाँदी की कुल्हाड़ी', icon: '🪙', price: 120, power: 2, cooldown: 0.38, bonusCoins: 10, bladeColor: 0xe2e8f0, handleColor: 0x475569, emissive: 0x1e293b, desc: '2 वार में पेड़ + ₹10/लट्ठा बोनस' },
        { id: 'gold', name: 'सुनहरी कुल्हाड़ी', icon: '✨', price: 260, power: 2.8, cooldown: 0.34, bonusCoins: 20, bladeColor: 0xfbbf24, handleColor: 0x92400e, emissive: 0x78350f, desc: 'तेज़ सुनहरी धार + ₹20/लट्ठा बोनस' },
        { id: 'diamond', name: 'हीरे की शांत कुल्हाड़ी', icon: '💎', price: 450, power: 4, cooldown: 0.30, bonusCoins: 35, bladeColor: 0x38bdf8, handleColor: 0x0f172a, emissive: 0x0284c7, desc: '1 वार में पेड़ + ₹35/लट्ठा बोनस' }
      ];

      // ==========================================
      // 3. DOM REFERENCES & SAVED STATE
      // ==========================================
      const canvas = document.getElementById('game-canvas');
      const container = document.getElementById('canvas-container');
      const floatingLayer = document.getElementById('floating-layer');
      const minimapCanvas = document.getElementById('minimap-canvas');
      const minimapCtx = minimapCanvas.getContext('2d');
      const minimapWrap = document.getElementById('minimap-wrap');
      const ingameRightHud = document.getElementById('ingame-right-hud');
      const ingameBottom = document.getElementById('ingame-bottom');
      const lobbyOverlay = document.getElementById('lobby-overlay');

      const lobbyCharTitle = document.getElementById('lobby-char-title');
      const tabChar = document.getElementById('tab-char');
      const tabOutfit = document.getElementById('tab-outfit');
      const tabHat = document.getElementById('tab-hat');
      const lobbyDrawer = document.getElementById('lobby-drawer');
      const drawerTitle = document.getElementById('drawer-title');
      const drawerOptions = document.getElementById('drawer-options');
      const btnCloseDrawer = document.getElementById('btn-close-drawer');

      const hudEnv = document.getElementById('hud-env');
      const hudCoins = document.getElementById('hud-coins');
      const hudLogs = document.getElementById('hud-logs');
      const hudTrees = document.getElementById('hud-trees');
      const hudLevel = document.getElementById('hud-level');
      const hudHearts = document.getElementById('hud-hearts');
      const btnWeather = document.getElementById('btn-weather');
      const btnShop = document.getElementById('btn-shop');
      const btnSound = document.getElementById('btn-sound');
      const btnPause = document.getElementById('btn-pause');
      const btnChop = document.getElementById('btn-chop');
      const btnChopP2 = document.getElementById('btn-chop-p2');
      const btnCamLeft = document.getElementById('btn-cam-left');
      const btnCamReset = document.getElementById('btn-cam-reset');
      const btnCamRight = document.getElementById('btn-cam-right');
      const btnP2Ai = document.getElementById('btn-p2-ai');
      const controlHelpText = document.getElementById('control-help-text');

      const btnMode1P = document.getElementById('btn-mode-1p');
      const btnMode2P = document.getElementById('btn-mode-2p');
      const btnLobbyShop = document.getElementById('btn-lobby-shop');
      const btnLobbyStart = document.getElementById('btn-lobby-start');

      const toastBanner = document.getElementById('toast-banner');
      const axeBadgeIcon = document.getElementById('axe-badge-icon');
      const axeBadgeName = document.getElementById('axe-badge-name');
      const hiddenBadge = document.getElementById('hidden-badge');
      const cinemaTop = document.getElementById('cinema-top');
      const cinemaBottom = document.getElementById('cinema-bottom');

      const shopOverlay = document.getElementById('shop-overlay');
      const shopCoins = document.getElementById('shop-coins');
      const shopList = document.getElementById('shop-list');
      const btnCloseShop = document.getElementById('btn-close-shop');

      const modalOverlay = document.getElementById('modal-overlay');
      const modalIcon = document.getElementById('modal-icon');
      const modalTitle = document.getElementById('modal-title');
      const modalDesc = document.getElementById('modal-desc');
      const modalStats = document.getElementById('modal-stats');
      const statTotalTrees = document.getElementById('stat-total-trees');
      const statLevel = document.getElementById('stat-level');
      const statCoins = document.getElementById('stat-coins');
      const statBest = document.getElementById('stat-best');
      const btnPrimary = document.getElementById('btn-primary-action');
      const btnSecondary = document.getElementById('btn-secondary-action');

      const audio = new ZenAudioEngine();

      let bestScore = 0;
      let savedCoins = 0;
      let unlockedAxes = ['wood', 'iron'];
      let equippedAxeId = 'wood';
      let selectedCharId = 'alok';
      let selectedOutfitId = 'br_red';
      let selectedHatId = 'shades';
      let openDrawerTab = null;
      let customGlbTemplate = null;

      try {
        bestScore = parseInt(localStorage.getItem('shant_van_4d_best') || '0', 10) || 0;
        savedCoins = parseInt(localStorage.getItem('shant_van_4d_coins') || '0', 10) || 0;
        const sa = JSON.parse(localStorage.getItem('shant_van_4d_axes') || 'null');
        if (Array.isArray(sa)) unlockedAxes = Array.from(new Set(['wood', 'iron', ...sa]));
        const se = localStorage.getItem('shant_van_4d_equipped');
        if (se && unlockedAxes.includes(se)) equippedAxeId = se;
      } catch (e) {}

      function persistProgress() {
        try {
          localStorage.setItem('shant_van_4d_best', String(bestScore));
          localStorage.setItem('shant_van_4d_coins', String(state.coins));
          localStorage.setItem('shant_van_4d_axes', JSON.stringify(unlockedAxes));
          localStorage.setItem('shant_van_4d_equipped', equippedAxeId);
        } catch (e) {}
      }

      function getEquippedAxe() {
        return AXES.find(a => a.id === equippedAxeId) || AXES[0];
      }

      // MASSIVE 10x OPEN-WORLD BATTLEGROUND MAP!
      const WORLD_HALF = 155;
      const ZONE_RADIUS = 130.0;
      const SELL_ZONES = [
        { x: -28, z: 28, r: 3.6 },
        { x: 68, z: -45, r: 3.6 },
        { x: -72, z: -62, r: 3.6 }
      ];
      const SELL_ZONE = SELL_ZONES[0];
      const MAX_CARRY = 6;

      const state = {
        mode: 'lobby',
        prevModeBeforeShop: 'lobby',
        twoPlayer: false,
        p2AiAssist: false,
        isRaining: false,
        level: 1,
        treesCutThisLevel: 0,
        targetTrees: 8,
        totalTreesCut: 0,
        coins: savedCoins,
        hearts: 3,
        time: 0,
        toastTimer: 0,
        camShake: 0,
        cinemaTimer: 0,
        cinemaTree: null,
        cinemaPlayerIdx: 0,
        camYaw: 0,
        camPitch: 0.58,
        camDist: 17.5,
        lobbyRotY: 0.22,
        players: [],
        houses: [], // Big Free Fire-style 2-story buildings with solid collisions!
        trees: [],
        logs: [],
        bushes: [],
        police: [],
        particles: [],
        fireflies: []
      };

      const keys = {};
      let chopButtonHeld = false;
      let chopP2ButtonHeld = false;
      let sprintButtonHeld = false;
      const activePointers = new Map();

      // ==========================================
      // 4. HUGE MAP TEXTURE + THREE.JS 4D ENGINE
      // ==========================================
      let renderer, scene, camera;
      let hemiLight, sunLight, lobbySpot;
      let worldGroup, lobbyGroup, particleGroup, rainMesh;
      let lobbyCharMesh = null;
      let raycaster = new THREE.Raycaster();
      let pointerNDC = new THREE.Vector2();
      let rafId = null;
      let lastTime = 0;

      function createBigMapGroundTexture() {
        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = 1024;
        const g = c.getContext('2d');

        g.fillStyle = '#1b4332';
        g.fillRect(0, 0, 1024, 1024);

        for (let i = 0; i < 1200; i++) {
          g.fillStyle = ['#153829', '#21523c', '#286046', '#122f22'][i % 4];
          g.beginPath();
          g.arc(Math.random() * 1024, Math.random() * 1024, 8 + Math.random() * 24, 0, Math.PI * 2);
          g.fill();
        }

        // Crossroad Battleground Dirt/Asphalt Roads (like Free Fire Bermuda compounds!)
        g.strokeStyle = 'rgba(120, 96, 74, 0.78)';
        g.lineWidth = 42;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(160, 860);
        g.quadraticCurveTo(460, 620, 520, 500);
        g.quadraticCurveTo(580, 360, 860, 180);
        g.stroke();

        g.beginPath();
        g.moveTo(180, 220);
        g.quadraticCurveTo(480, 440, 840, 780);
        g.stroke();

        g.strokeStyle = 'rgba(168, 140, 110, 0.42)';
        g.lineWidth = 20;
        g.stroke();

        const tex = new THREE.CanvasTexture(c);
        tex.needsUpdate = true;
        return tex;
      }

      function initThree() {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x0f2a1f);
        scene.fog = new THREE.FogExp2(0x0f2a1f, 0.0042);

        camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 420);

        hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x064e3b, 0.98);
        scene.add(hemiLight);

        sunLight = new THREE.DirectionalLight(0xfef3c7, 1.28);
        sunLight.position.set(24, 38, 22);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.width = 1024;
        sunLight.shadow.mapSize.height = 1024;
        const d = 52;
        sunLight.shadow.camera.left = -d;
        sunLight.shadow.camera.right = d;
        sunLight.shadow.camera.top = d;
        sunLight.shadow.camera.bottom = -d;
        scene.add(sunLight);

        lobbySpot = new THREE.PointLight(0xfffbeb, 1.35, 22);
        lobbySpot.position.set(0, 3.6, 5.2);
        scene.add(lobbySpot);

        const groundTex = createBigMapGroundTexture();
        const ground = new THREE.Mesh(
          new THREE.CircleGeometry(WORLD_HALF + 16, 64),
          new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.94 })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        scene.add(ground);

        const zoneRing = new THREE.Mesh(
          new THREE.RingGeometry(ZONE_RADIUS - 0.3, ZONE_RADIUS + 0.3, 80),
          new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
        );
        zoneRing.rotation.x = -Math.PI / 2;
        zoneRing.position.y = 0.05;
        scene.add(zoneRing);

        worldGroup = new THREE.Group();
        scene.add(worldGroup);

        particleGroup = new THREE.Group();
        scene.add(particleGroup);

        // 4D Rain across huge map
        const rainCount = 900;
        const rainGeo = new THREE.BufferGeometry();
        const rainPos = new Float32Array(rainCount * 3);
        for (let i = 0; i < rainCount; i++) {
          rainPos[i * 3] = (Math.random() - 0.5) * 90;
          rainPos[i * 3 + 1] = Math.random() * 24;
          rainPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
        }
        rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
        rainMesh = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.18, transparent: true, opacity: 0.65 }));
        rainMesh.visible = false;
        scene.add(rainMesh);

        // Free Fire-Style Battle Lobby Platform + Big House Backdrop!
        lobbyGroup = new THREE.Group();
        const baseOuter = new THREE.Mesh(
          new THREE.CylinderGeometry(2.1, 2.5, 0.28, 36),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4 })
        );
        baseOuter.position.y = 0.14;
        lobbyGroup.add(baseOuter);

        const baseInner = new THREE.Mesh(
          new THREE.CylinderGeometry(1.75, 1.85, 0.34, 36),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 })
        );
        baseInner.position.y = 0.17;
        lobbyGroup.add(baseInner);

        const glowRing = new THREE.Mesh(
          new THREE.RingGeometry(1.78, 2.02, 44),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
        );
        glowRing.rotation.x = -Math.PI / 2;
        glowRing.position.y = 0.35;
        lobbyGroup.add(glowRing);

        // Big Free Fire-style House + Trees in Lobby Background
        const bgHouse = createBigHouse3D(-7.5, -12, 0.35, 'twoStory');
        lobbyGroup.add(bgHouse.mesh);
        const bgTower = createWatchtower3D(7.5, -11);
        lobbyGroup.add(bgTower);
        [[-12, -8, 'pine'], [11, -7, 'golden'], [2.5, -13, 'normal']].forEach(([tx, tz, kind]) => {
          lobbyGroup.add(createTree3D(tx, tz, null, kind).root);
        });
        scene.add(lobbyGroup);
      }

      // ==========================================
      // BIG FREE FIRE-STYLE HOUSES & WATCHTOWERS!
      // ==========================================
      function createBigHouse3D(x, z, rotY = 0, style = 'twoStory') {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        // Keep axis-aligned (rotY=0) for rock-solid doorway & wall collision!
        const w = style === 'twoStory' ? 9.6 : 8.4;
        const d = style === 'twoStory' ? 7.8 : 6.8;
        const hw = w / 2;
        const hd = d / 2;
        const wallH = 3.5;
        const t = 0.35; // wall thickness
        const doorW = 2.6; // wide open doorway to walk right inside!

        const wallColor = style === 'twoStory' ? 0xd6cfc2 : (style === 'villa' ? 0xe7d3b7 : 0xcbd5e1);
        const trimColor = style === 'twoStory' ? 0x7c2d12 : (style === 'villa' ? 0x991b1b : 0x334155);
        const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.84 });
        const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.78 });
        const roofMat = new THREE.MeshStandardMaterial({ color: style === 'villa' ? 0x9a3412 : 0x475569, roughness: 0.75 });
        const floorMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 });
        const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.5, emissive: 0x0c4a6e });

        // Interior Wooden Floor (walkable!)
        const floor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.16, d - 0.1), floorMat);
        floor.position.y = 0.08;
        floor.receiveShadow = true;
        g.add(floor);

        // Back Wall (solid)
        const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, t), wallMat);
        backWall.position.set(0, wallH / 2, -hd + t / 2);
        backWall.castShadow = true;
        g.add(backWall);

        // Left & Right Walls (solid with windows)
        const leftWall = new THREE.Mesh(new THREE.BoxGeometry(t, wallH, d), wallMat);
        leftWall.position.set(-hw + t / 2, wallH / 2, 0);
        leftWall.castShadow = true;
        g.add(leftWall);

        const rightWall = new THREE.Mesh(new THREE.BoxGeometry(t, wallH, d), wallMat);
        rightWall.position.set(hw - t / 2, wallH / 2, 0);
        rightWall.castShadow = true;
        g.add(rightWall);

        // Front Wall split into Left & Right segments leaving a WIDE OPEN DOORWAY in the middle!
        const sideSegW = (w - doorW) / 2;
        const frontL = new THREE.Mesh(new THREE.BoxGeometry(sideSegW, wallH, t), wallMat);
        frontL.position.set(-hw + sideSegW / 2, wallH / 2, hd - t / 2);
        frontL.castShadow = true;
        g.add(frontL);

        const frontR = new THREE.Mesh(new THREE.BoxGeometry(sideSegW, wallH, t), wallMat);
        frontR.position.set(hw - sideSegW / 2, wallH / 2, hd - t / 2);
        frontR.castShadow = true;
        g.add(frontR);

        // Doorway Header Arch & Glowing Green "अंदर आएं" Threshold Strip
        const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.3, 0.7, t + 0.15), trimMat);
        doorHeader.position.set(0, wallH - 0.35, hd - t / 2);
        g.add(doorHeader);

        const doorMat = new THREE.Mesh(
          new THREE.PlaneGeometry(doorW - 0.2, 1.0),
          new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
        );
        doorMat.rotation.x = -Math.PI / 2;
        doorMat.position.set(0, 0.17, hd + 0.35);
        g.add(doorMat);

        // Windows on front sides
        [-hw + sideSegW / 2, hw - sideSegW / 2].forEach((wx) => {
          const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.42), glassMat);
          win.position.set(wx, 1.85, hd - t / 2);
          g.add(win);
        });

        // Interior Details: Wooden Table, Supply Crate & Warm Ceiling Glow
        const table = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, 1.1), new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 }));
        table.position.set(-hw + 1.8, 0.5, -hd + 1.4);
        g.add(table);

        const lootBox = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 1.0), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 }));
        lootBox.position.set(hw - 1.5, 0.53, -hd + 1.3);
        g.add(lootBox);

        const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.95 }));
        rug.rotation.x = -Math.PI / 2;
        rug.position.set(0, 0.17, -0.4);
        g.add(rug);

        // Upper Story / Roof Group (Automatically hides when player walks INSIDE so you can see clearly!)
        const roofGroup = new THREE.Group();
        if (style === 'twoStory' || style === 'villa') {
          const balc = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.24, d + 0.6), trimMat);
          balc.position.y = wallH + 0.12;
          roofGroup.add(balc);

          const f2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 2.8, d * 0.86), wallMat);
          f2.position.y = wallH + 1.6;
          f2.castShadow = true;
          roofGroup.add(f2);

          const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.72, 2.2, 4), roofMat);
          roof.rotation.y = Math.PI / 4;
          roof.position.y = wallH + 4.1;
          roof.castShadow = true;
          roofGroup.add(roof);
        } else {
          const flatRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.28, d + 0.4), roofMat);
          flatRoof.position.y = wallH + 0.14;
          roofGroup.add(flatRoof);
        }
        g.add(roofGroup);

        return { mesh: g, roofGroup, x, z, w, d, hw, hd, doorW, radius: Math.max(w, d) * 0.55 };
      }

      // Free Fire-Style Wooden Watchtower
      function createWatchtower3D(x, z) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 });
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
        [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]].forEach(([px, pz]) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 6.2, 8), woodMat);
          post.position.set(px, 3.1, pz);
          post.castShadow = true;
          g.add(post);
        });
        const deck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 2.8), woodMat);
        deck.position.y = 3.8;
        g.add(deck);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.75, 2.85), new THREE.MeshStandardMaterial({ color: 0x451a03, wireframe: false, roughness: 0.9 }));
        rail.position.y = 4.3;
        g.add(rail);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.3, 4), roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 6.65;
        g.add(roof);
        return g;
      }

      function createSellTruck3D(x, z) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        g.rotation.y = Math.PI * 0.25;
        const sellRing = new THREE.Mesh(
          new THREE.RingGeometry(2.6, 3.1, 36),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
        );
        sellRing.rotation.x = -Math.PI / 2;
        sellRing.position.y = 0.06;
        g.add(sellRing);

        const bedMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
        const cabMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55, metalness: 0.2 });
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });

        const bed = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.6, 2.4), bedMat);
        bed.position.set(0, 0.76, -0.6);
        bed.castShadow = true;
        g.add(bed);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.2, 1.25), cabMat);
        cab.position.set(0, 1.06, 1.25);
        cab.castShadow = true;
        g.add(cab);
        const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.48, 0.08), new THREE.MeshStandardMaterial({ color: 0xbae6fd, metalness: 0.5, roughness: 0.1 }));
        windshield.position.set(0, 1.3, 1.88);
        g.add(windshield);
        [[-0.9, 0.38, -1.2], [0.9, 0.38, -1.2], [-0.9, 0.38, 1.2], [0.9, 0.38, 1.2]].forEach(([wx, wy, wz]) => {
          const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 12), wheelMat);
          wh.rotation.z = Math.PI / 2;
          wh.position.set(wx, wy, wz);
          g.add(wh);
        });
        return g;
      }

      function createPond3D(x, z) {
        const g = new THREE.Group();
        g.position.set(x, 0.04, z);
        const water = new THREE.Mesh(
          new THREE.CircleGeometry(4.2, 28),
          new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.86 })
        );
        water.rotation.x = -Math.PI / 2;
        g.add(water);
        const bank = new THREE.Mesh(
          new THREE.RingGeometry(4.15, 4.7, 28),
          new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.95, side: THREE.DoubleSide })
        );
        bank.rotation.x = -Math.PI / 2;
        bank.position.y = -0.01;
        g.add(bank);
        return g;
      }

      function createRock3D(x, z, scale) {
        const rock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.95 * scale, 0),
          new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 })
        );
        rock.position.set(x, 0.42 * scale, z);
        rock.scale.set(1.25, 0.78, 1.0);
        rock.rotation.y = Math.random() * 6;
        rock.castShadow = true;
        return rock;
      }

      // ==========================================
      // FREE FIRE-STYLE ATHLETIC 3D HERO CHARACTER!
      // ==========================================
      function createBattleHero3D(charId, outfitId, hatId, axeObj, ringColorHex) {
        const ch = CHARACTERS.find(c => c.id === charId) || CHARACTERS[0];
        const out = OUTFITS.find(o => o.id === outfitId) || OUTFITS[0];
        const hat = HATS.find(h => h.id === hatId) || HATS[0];

        const root = new THREE.Group();
        const bodyWrap = new THREE.Group();
        bodyWrap.scale.setScalar(ch.scale);
        root.add(bodyWrap);

        const skinMat = new THREE.MeshStandardMaterial({ color: ch.skin, roughness: 0.58 });
        const hairMat = new THREE.MeshStandardMaterial({ color: ch.hair, roughness: 0.78 });
        const jacketMat = new THREE.MeshStandardMaterial({ color: out.jacket, roughness: 0.65, metalness: 0.15 });
        const accentMat = new THREE.MeshStandardMaterial({ color: out.accent, roughness: 0.5, metalness: 0.25 });
        const neonMat = new THREE.MeshBasicMaterial({ color: out.neon });
        const pantsMat = new THREE.MeshStandardMaterial({ color: out.pants, roughness: 0.8 });
        const bootMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.7 });
        const gloveMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.75 });
        const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const pupilMat = new THREE.MeshBasicMaterial({ color: 0x09090b });

        // Drag Ring & Arrow
        const dragRing = new THREE.Mesh(
          new THREE.RingGeometry(0.85, 1.08, 28),
          new THREE.MeshBasicMaterial({ color: ringColorHex, transparent: true, opacity: 0.58, side: THREE.DoubleSide })
        );
        dragRing.rotation.x = -Math.PI / 2;
        dragRing.position.y = 0.06;
        root.add(dragRing);

        const dirArrow = new THREE.Mesh(
          new THREE.ConeGeometry(0.28, 0.72, 6),
          new THREE.MeshBasicMaterial({ color: ringColorHex })
        );
        dirArrow.rotation.x = Math.PI / 2;
        dirArrow.position.set(0, 0.14, 1.38);
        dirArrow.visible = false;
        root.add(dirArrow);

        // Athletic Combat Legs with Knee Pads & High-Top Boots
        const buildLeg = (sideX) => {
          const leg = new THREE.Group();
          leg.position.set(sideX, 0.98, 0);
          const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.11, 0.5, 12), pantsMat);
          thigh.position.y = -0.25;
          thigh.castShadow = true;
          leg.add(thigh);
          // Tactical Knee Pad
          const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.16), accentMat);
          kneePad.position.set(0, -0.5, 0.06);
          leg.add(kneePad);
          const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.088, 0.44, 12), pantsMat);
          calf.position.y = -0.7;
          calf.castShadow = true;
          leg.add(calf);
          // Combat Boot with neon sole trim
          const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.34), bootMat);
          boot.position.set(0, -0.9, 0.06);
          leg.add(boot);
          const sole = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.04, 0.35), neonMat);
          sole.position.set(0, -0.98, 0.06);
          leg.add(sole);
          return leg;
        };
        const leftLeg = buildLeg(-0.16);
        const rightLeg = buildLeg(0.16);
        bodyWrap.add(leftLeg);
        bodyWrap.add(rightLeg);

        // Waist & Tactical Utility Belt
        const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.22, 14), pantsMat);
        hips.position.y = 1.04;
        hips.scale.set(1.1, 1, 0.76);
        bodyWrap.add(hips);

        const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 16), bootMat);
        belt.position.y = 1.13;
        belt.scale.set(1.12, 1, 0.8);
        bodyWrap.add(belt);
        const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.06), neonMat);
        buckle.position.set(0, 1.13, 0.22);
        bodyWrap.add(buckle);

        // Athletic V-Tapered Battle Jacket + Neon Chest Stripes
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.24, 0.72, 16), jacketMat);
        torso.position.y = 1.52;
        torso.scale.set(1.14, 1, 0.74);
        torso.castShadow = true;
        bodyWrap.add(torso);

        // Tactical Armor Collar & Chest Accent
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.14, 14), accentMat);
        collar.position.y = 1.88;
        bodyWrap.add(collar);

        // Crimson chest armor panels + gold center zipper + brown shoulder straps (matching T-Pose Hero!)
        [-0.18, 0.18].forEach((sx) => {
          const panel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.08), accentMat);
          panel.position.set(sx, 1.52, 0.22);
          bodyWrap.add(panel);
          const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.66, 0.1), new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 }));
          strap.position.set(sx * 1.15, 1.54, 0.23);
          bodyWrap.add(strap);
        });
        const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.62, 0.06), neonMat);
        zipper.position.set(0, 1.5, 0.25);
        bodyWrap.add(zipper);

        // Tactical Backpack + Carried Logs Stack on Back
        const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.24), accentMat);
        backpack.position.set(0, 1.52, -0.28);
        backpack.castShadow = true;
        bodyWrap.add(backpack);

        const backStack = new THREE.Group();
        backStack.position.set(0, 1.32, -0.48);
        bodyWrap.add(backStack);

        // Broad Armored Shoulders
        [-0.38, 0.38].forEach((sx) => {
          const sh = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 12), accentMat);
          sh.position.set(sx, 1.8, 0);
          bodyWrap.add(sh);
        });

        // Neck & Stylized Sharp Battle Royale Head
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.16, 12), skinMat);
        neck.position.y = 1.94;
        bodyWrap.add(neck);

        const headGroup = new THREE.Group();
        headGroup.position.y = 2.18;
        const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 20), skinMat);
        skull.scale.set(0.92, 1.08, 0.96);
        skull.castShadow = true;
        headGroup.add(skull);

        // Eyes & Determined Eyebrows
        [-0.08, 0.08].forEach((ex) => {
          const ew = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), eyeWhiteMat);
          ew.position.set(ex, 0.03, 0.21);
          headGroup.add(ew);
          const ep = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), pupilMat);
          ep.position.set(ex, 0.03, 0.24);
          headGroup.add(ep);
          const brow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.025), hairMat);
          brow.position.set(ex, 0.085, 0.22);
          brow.rotation.z = ex < 0 ? -0.14 : 0.14;
          headGroup.add(brow);
        });

        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.065, 8), skinMat);
        nose.rotation.x = Math.PI / 2.2;
        nose.position.set(0, -0.02, 0.24);
        headGroup.add(nose);

        const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.014, 0.02), new THREE.MeshBasicMaterial({ color: 0x7f1d1d }));
        mouth.position.set(0, -0.1, 0.22);
        headGroup.add(mouth);

        // Stylish Spiky Free Fire Hero Hair!
        const hairBase = new THREE.Mesh(new THREE.SphereGeometry(0.248, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
        hairBase.position.y = 0.03;
        headGroup.add(hairBase);

        if (ch.spikes) {
          [[-0.1, 0.26, 0.12, -0.3], [0, 0.3, 0.14, 0], [0.1, 0.26, 0.12, 0.3], [-0.14, 0.22, -0.05, -0.5], [0.14, 0.22, -0.05, 0.5]].forEach(([hx, hy, hz, rz]) => {
            const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 6), hairMat);
            spike.position.set(hx, hy, hz);
            spike.rotation.z = rz;
            spike.rotation.x = 0.25;
            headGroup.add(spike);
          });
        }
        if (ch.longHair) {
          const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.04, 0.44, 10), hairMat);
          tail.position.set(0, -0.06, -0.22);
          tail.rotation.x = 0.4;
          headGroup.add(tail);
        }

        // Cool Headgear / Shades Options
        if (hat.id === 'shades' || hat.id === 'bandana') {
          const visorGlass = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.09, 0.08),
            new THREE.MeshStandardMaterial({ color: hat.color, emissive: hat.color, emissiveIntensity: 0.45, metalness: 0.8, roughness: 0.1 })
          );
          visorGlass.position.set(0, 0.035, 0.225);
          headGroup.add(visorGlass);
        }
        if (hat.id === 'bandana') {
          const band = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.04, 8, 20), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
          band.rotation.x = Math.PI / 2;
          band.position.y = 0.12;
          headGroup.add(band);
        } else if (hat.id === 'cap') {
          const capMat = new THREE.MeshStandardMaterial({ color: hat.color, roughness: 0.65 });
          const dome = new THREE.Mesh(new THREE.SphereGeometry(0.265, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
          dome.position.y = 0.07;
          headGroup.add(dome);
          const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.24), capMat);
          visor.position.set(0, 0.13, 0.23);
          headGroup.add(visor);
        } else if (hat.id === 'straw') {
          const hatMat = new THREE.MeshStandardMaterial({ color: hat.color, roughness: 0.85 });
          const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.05, 20), hatMat);
          brim.position.y = 0.21;
          headGroup.add(brim);
          const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.28, 0.2, 16), hatMat);
          crown.position.y = 0.31;
          headGroup.add(crown);
        }
        bodyWrap.add(headGroup);

        // Tactical Arms with Gloves
        const buildArm = (sideX) => {
          const arm = new THREE.Group();
          arm.position.set(sideX, 1.78, 0);
          const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.082, 0.38, 10), jacketMat);
          upper.position.y = -0.19;
          arm.add(upper);
          const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.065, 0.34, 10), skinMat);
          fore.position.y = -0.52;
          arm.add(fore);
          const glove = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), gloveMat);
          glove.position.y = -0.7;
          arm.add(glove);
          return arm;
        };
        const leftArm = buildArm(-0.42);
        const rightArm = buildArm(0.42);
        bodyWrap.add(leftArm);
        bodyWrap.add(rightArm);

        // 3D Axe
        const axeGroup = new THREE.Group();
        axeGroup.position.set(0, -0.68, 0.12);
        axeGroup.rotation.x = Math.PI / 2.2;
        const handleMat = new THREE.MeshStandardMaterial({ color: axeObj.handleColor, roughness: 0.7 });
        const bladeMat = new THREE.MeshStandardMaterial({ color: axeObj.bladeColor, metalness: 0.75, roughness: 0.25, emissive: axeObj.emissive });
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.15, 10), handleMat);
        handle.position.y = 0.42;
        axeGroup.add(handle);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.44), bladeMat);
        blade.position.set(0, 0.92, 0.16);
        axeGroup.add(blade);
        rightArm.add(axeGroup);

        if (customGlbTemplate) {
          bodyWrap.visible = false;
          const glbClone = customGlbTemplate.clone(true);
          root.add(glbClone);
        }
        return { root, bodyWrap, headGroup, backStack, leftLeg, rightLeg, leftArm, rightArm, handleMat, bladeMat, dirArrow, dragRing };
      }

      function syncPlayerBackLogs(pl) {
        const stack = pl.mesh.backStack;
        while (stack.children.length > 0) stack.remove(stack.children[0]);
        pl.carriedLogs.forEach((logInfo, idx) => {
          const mat = new THREE.MeshStandardMaterial({
            color: logInfo.golden ? 0xfbbf24 : 0x78350f,
            emissive: logInfo.golden ? 0x78350f : 0x000000,
            roughness: 0.75
          });
          const logMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.95, 8), mat);
          logMesh.rotation.z = Math.PI / 2;
          logMesh.position.set(0, idx * 0.19, 0);
          stack.add(logMesh);
        });
      }

      function createPolice3D(visionRange, visionHalfAngle) {
        const root = new THREE.Group();
        const khakiMat = new THREE.MeshStandardMaterial({ color: 0xc29b61, roughness: 0.78 });
        const khakiDarkMat = new THREE.MeshStandardMaterial({ color: 0xa67c46, roughness: 0.82 });
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xdda574, roughness: 0.65 });
        const bootMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
        const beltMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.6 });
        const badgeMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.2 });

        const makeLeg = (sx) => {
          const g = new THREE.Group();
          g.position.set(sx, 0.9, 0);
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.82, 10), khakiDarkMat);
          leg.position.y = -0.4;
          g.add(leg);
          const boot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), bootMat);
          boot.scale.set(0.95, 0.75, 1.6);
          boot.position.set(0, -0.84, 0.06);
          g.add(boot);
          return g;
        };
        const leftLeg = makeLeg(-0.17);
        const rightLeg = makeLeg(0.17);
        root.add(leftLeg);
        root.add(rightLeg);

        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.74, 14), khakiMat);
        torso.position.y = 1.38;
        torso.scale.set(1.12, 1, 0.76);
        torso.castShadow = true;
        root.add(torso);

        const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 14), beltMat);
        belt.position.y = 1.02;
        root.add(belt);

        const badge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.05), badgeMat);
        badge.position.set(0.16, 1.54, 0.24);
        root.add(badge);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 16), skinMat);
        head.position.y = 2.04;
        root.add(head);

        const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.26, 0.18, 16), khakiDarkMat);
        capTop.position.y = 2.28;
        root.add(capTop);
        const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 16), new THREE.MeshStandardMaterial({ color: 0x7f1d1d }));
        capBand.position.y = 2.2;
        root.add(capBand);
        const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.24), bootMat);
        capVisor.position.set(0, 2.18, 0.24);
        root.add(capVisor);

        const rightArm = new THREE.Group();
        rightArm.position.set(0.4, 1.66, 0);
        const rArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.62, 10), khakiMat);
        rArmMesh.position.y = -0.3;
        rightArm.add(rArmMesh);
        const lathi = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 8), new THREE.MeshStandardMaterial({ color: 0x78350f }));
        lathi.position.set(0, -0.55, 0.48);
        lathi.rotation.x = Math.PI / 2.2;
        rightArm.add(lathi);
        root.add(rightArm);

        const coneGeo = new THREE.CircleGeometry(visionRange, 22, -visionHalfAngle + Math.PI / 2, visionHalfAngle * 2);
        const coneMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false });
        const coneMesh = new THREE.Mesh(coneGeo, coneMat);
        coneMesh.rotation.x = -Math.PI / 2;
        coneMesh.rotation.z = Math.PI;
        coneMesh.position.y = 0.07;
        root.add(coneMesh);

        const alertMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
        const alertDot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), alertMat);
        alertDot.position.y = 2.85;
        alertDot.visible = false;
        root.add(alertDot);

        return { root, leftLeg, rightLeg, coneMat, alertDot, alertMat };
      }

      function createTree3D(x, z, treeRef, kind = 'normal') {
        const root = new THREE.Group();
        root.position.set(x, 0, z);

        const trunkMat = new THREE.MeshStandardMaterial({ color: kind === 'golden' ? 0x92400e : 0x6b3e26, roughness: 0.9 });
        const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.65, 10), trunkMat);
        stump.position.y = 0.32;
        stump.castShadow = true;
        root.add(stump);

        const stumpTop = new THREE.Mesh(
          new THREE.CircleGeometry(0.53, 10),
          new THREE.MeshStandardMaterial({ color: kind === 'golden' ? 0xfde047 : 0xfcd34d })
        );
        stumpTop.rotation.x = -Math.PI / 2;
        stumpTop.position.y = 0.66;
        root.add(stumpTop);

        const upper = new THREE.Group();
        upper.position.y = 0.6;
        const trunkH = kind === 'pine' ? 3.4 : 2.8;
        const upperTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.54, trunkH, 10), trunkMat);
        upperTrunk.position.y = trunkH / 2;
        upperTrunk.castShadow = true;
        upperTrunk.userData.treeRef = treeRef;
        upper.add(upperTrunk);

        const notchRing = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.22, 10), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
        notchRing.position.y = 0.45;
        notchRing.visible = false;
        upper.add(notchRing);

        const clickables = [upperTrunk];
        if (kind === 'pine') {
          const pMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.8 });
          [[2.4, 1.9, 1.8], [3.6, 1.5, 1.6], [4.6, 1.05, 1.3]].forEach(([py, pr, ph]) => {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(pr, ph, 10), pMat);
            cone.position.y = py;
            cone.castShadow = true;
            cone.userData.treeRef = treeRef;
            upper.add(cone);
            clickables.push(cone);
          });
        } else if (kind === 'golden') {
          const gMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0x92400e, roughness: 0.45, metalness: 0.35 });
          const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.8, 1), gMat);
          c1.position.set(0, 3.25, 0);
          c1.castShadow = true;
          c1.userData.treeRef = treeRef;
          upper.add(c1);
          const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 1), gMat);
          c2.position.set(0.4, 4.4, -0.2);
          c2.userData.treeRef = treeRef;
          upper.add(c2);
          clickables.push(c1, c2);
        } else {
          const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82 });
          const leafLight = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.78 });
          const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75, 1), leafMat);
          c1.position.set(0, 3.2, 0);
          c1.castShadow = true;
          c1.userData.treeRef = treeRef;
          upper.add(c1);
          const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 1), leafLight);
          c2.position.set(0.4, 4.35, -0.2);
          c2.userData.treeRef = treeRef;
          upper.add(c2);
          clickables.push(c1, c2);
        }

        root.add(upper);

        const ringMat = new THREE.MeshBasicMaterial({ color: kind === 'golden' ? 0xfbbf24 : 0x4ade80, transparent: true, opacity: kind === 'golden' ? 0.45 : 0.0, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.38, 28), ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.06;
        root.add(ring);

        return { root, upper, ringMat, notchRing, clickables };
      }

      function createBush3D(x, z) {
        const root = new THREE.Group();
        root.position.set(x, 0, z);
        const bushMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.88 });
        const bushLight = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.8 });
        [[0, 0.75, 0, 1.2], [-0.75, 0.55, 0.4, 0.85], [0.78, 0.58, -0.35, 0.9], [0.2, 0.55, 0.75, 0.8]].forEach(([bx, by, bz, br], idx) => {
          const m = new THREE.Mesh(new THREE.DodecahedronGeometry(br, 1), idx % 2 === 0 ? bushMat : bushLight);
          m.position.set(bx, by, bz);
          m.castShadow = true;
          root.add(m);
        });
        return root;
      }

      // ==========================================
      // 5. FLOATING TEXT & HELPERS
      // ==========================================
      function spawnFloatingText(wx, wy, wz, text, color = '#fde047') {
        const v = new THREE.Vector3(wx, wy, wz);
        v.project(camera);
        if (v.z > 1) return;
        const rect = canvas.getBoundingClientRect();
        const sx = (v.x * 0.5 + 0.5) * rect.width;
        const sy = (-v.y * 0.5 + 0.5) * rect.height;
        const el = document.createElement('div');
        el.className = 'floating-text text-sm sm:text-base';
        el.style.left = `${sx}px`;
        el.style.top = `${sy}px`;
        el.style.color = color;
        el.textContent = text;
        floatingLayer.appendChild(el);
        requestAnimationFrame(() => {
          el.style.transform = 'translate(-50%, -170%) scale(1.12)';
          el.style.opacity = '0';
        });
        setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 950);
      }

      function dist2D(x1, z1, x2, z2) { return Math.hypot(x2 - x1, z2 - z1); }
      function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
      function angleDiff(a, b) {
        let d = b - a;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        return d;
      }

      function showToast(msg, duration = 2.2) {
        toastBanner.textContent = msg;
        toastBanner.style.opacity = '1';
        state.toastTimer = duration;
      }

      function updateHUD() {
        const axe = getEquippedAxe();
        const ch = CHARACTERS.find(c => c.id === selectedCharId) || CHARACTERS[0];
        const carried = state.players.reduce((s, pl) => s + pl.carriedLogs.length, 0);
        const cap = Math.max(1, state.players.length) * MAX_CARRY;

        hudCoins.textContent = `₹${state.coins}`;
        hudLogs.textContent = `${carried}/${cap}`;
        hudTrees.textContent = `${state.treesCutThisLevel} / ${state.targetTrees}`;
        hudLevel.textContent = String(state.level);
        hudHearts.textContent = '❤️'.repeat(Math.max(0, state.hearts)) + '🖤'.repeat(Math.max(0, 3 - state.hearts));
        shopCoins.textContent = `🪙 ₹${state.coins}`;
        axeBadgeIcon.textContent = axe.icon;
        axeBadgeName.textContent = axe.name;
        lobbyCharTitle.textContent = `${ch.name} • ${state.twoPlayer ? '2 प्लेयर साथ' : '1 प्लेयर'}`;
      }

      function rebuildLobbyCharacter() {
        if (lobbyCharMesh) lobbyGroup.remove(lobbyCharMesh.root);
        lobbyCharMesh = createBattleHero3D(selectedCharId, selectedOutfitId, selectedHatId, getEquippedAxe(), 0x34d399);
        lobbyCharMesh.root.position.set(0, 0.34, 0);
        lobbyCharMesh.dragRing.visible = false;
        lobbyGroup.add(lobbyCharMesh.root);
        updateHUD();
      }

      function updateModeButtons() {
        btnMode1P.className = `px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition whitespace-nowrap ${
          !state.twoPlayer ? 'bg-emerald-500 text-emerald-950' : 'text-emerald-200 hover:bg-emerald-800/60'
        }`;
        btnMode2P.className = `px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition whitespace-nowrap ${
          state.twoPlayer ? 'bg-purple-400 text-purple-950' : 'text-emerald-200 hover:bg-emerald-800/60'
        }`;
        updateHUD();
      }

      function closeDrawer() {
        openDrawerTab = null;
        lobbyDrawer.classList.add('hidden');
      }

      function openDrawer(tab) {
        audio.init();
        if (openDrawerTab === tab) { closeDrawer(); return; }
        openDrawerTab = tab;
        lobbyDrawer.classList.remove('hidden');
        drawerOptions.innerHTML = '';

        let list = [], activeId = '', onSelect = null;
        if (tab === 'char') { drawerTitle.textContent = '🕶️ हीरो चुनें'; list = CHARACTERS; activeId = selectedCharId; onSelect = (id) => { selectedCharId = id; }; }
        else if (tab === 'outfit') { drawerTitle.textContent = '🧥 बैटल बंडल / कपड़े'; list = OUTFITS; activeId = selectedOutfitId; onSelect = (id) => { selectedOutfitId = id; }; }
        else if (tab === 'hat') { drawerTitle.textContent = '🧢 स्टाइल / चश्मा'; list = HATS; activeId = selectedHatId; onSelect = (id) => { selectedHatId = id; }; }

        list.forEach((item) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          const isSel = item.id === activeId;
          btn.className = `w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition active:scale-95 flex items-center justify-between ${
            isSel ? 'bg-amber-400 text-emerald-950 shadow' : 'bg-emerald-950/75 text-emerald-100 border border-emerald-500/25 hover:bg-emerald-800/70'
          }`;
          btn.innerHTML = `<span>${item.name}</span><span>${isSel ? '✓' : ''}</span>`;
          btn.addEventListener('click', () => {
            audio.playCoin();
            onSelect(item.id);
            rebuildLobbyCharacter();
            openDrawerTab = null;
            openDrawer(tab);
          });
          drawerOptions.appendChild(btn);
        });
      }

      function enterLobby() {
        state.mode = 'lobby';
        closeDrawer();
        worldGroup.visible = false;
        lobbyGroup.visible = true;
        lobbySpot.visible = true;
        lobbyOverlay.classList.remove('hidden');
        minimapWrap.classList.add('hidden');
        ingameRightHud.classList.add('hidden');
        ingameBottom.classList.add('hidden');
        hideModal();
        updateModeButtons();
        rebuildLobbyCharacter();
      }

      function clearWorld() {
        while (worldGroup.children.length > 0) worldGroup.remove(worldGroup.children[0]);
        while (particleGroup.children.length > 0) particleGroup.remove(particleGroup.children[0]);
        state.players = [];
        state.houses = [];
        state.trees = [];
        state.logs = [];
        state.bushes = [];
        state.police = [];
        state.particles = [];
        state.fireflies = [];
        state.cinemaTimer = 0;
        state.cinemaTree = null;
      }

      function buildLevel(levelNum) {
        clearWorld();
        state.level = levelNum;
        state.treesCutThisLevel = 0;
        state.targetTrees = 6 + levelNum * 2;
        state.camYaw = 0;
        state.camPitch = 0.58;
        state.camDist = 17.5;

        // 1. Place 10 BIG ENTERABLE Free Fire-Style Houses across the 10x Open-World Map!
        const houseSpots = [
          [-16, 8, 0, 'twoStory'],
          [18, -18, 0, 'villa'],
          [42, 24, 0, 'twoStory'],
          [-52, -26, 0, 'twoStory'],
          [6, -58, 0, 'villa'],
          [66, -12, 0, 'bunker'],
          [-68, 38, 0, 'villa'],
          [14, 62, 0, 'twoStory'],
          [-26, -84, 0, 'bunker'],
          [82, -68, 0, 'twoStory']
        ];
        houseSpots.forEach(([hx, hz, rot, style]) => {
          const hObj = createBigHouse3D(hx, hz, rot, style);
          worldGroup.add(hObj.mesh);
          state.houses.push(hObj);
        });

        // 2. Watchtowers, 3 Sell Trucks across the huge map, 2 Ponds & Boulders
        [[0, 0], [-45, -10], [48, -48], [30, 75]].forEach(([wx, wz]) => worldGroup.add(createWatchtower3D(wx, wz)));
        SELL_ZONES.forEach(sz => worldGroup.add(createSellTruck3D(sz.x, sz.z)));
        worldGroup.add(createPond3D(34, -4));
        worldGroup.add(createPond3D(-42, 64));
        [[-10, 36, 1.4], [52, -30, 1.6], [-78, -24, 1.5], [22, 82, 1.4], [-18, -52, 1.7], [86, 20, 1.5]].forEach(([rx, rz, rs]) => {
          worldGroup.add(createRock3D(rx, rz, rs));
        });

        // 3. Battle Hero Players near Sell Truck clearing
        const p1Mesh = createBattleHero3D(selectedCharId, selectedOutfitId, selectedHatId, getEquippedAxe(), 0x34d399);
        worldGroup.add(p1Mesh.root);
        state.players.push({
          idx: 0, x: -20, z: 20, r: 0.85, speed: 11.4, facing: Math.PI * 0.75,
          chopCooldown: 0, axeSwing: 0, walkCycle: 0, stepTimer: 0, hidden: false, invuln: 1.6,
          dragVecX: 0, dragVecZ: 0, dragging: false, autoTargetTree: null,
          carriedLogs: [], mesh: p1Mesh
        });

        if (state.twoPlayer) {
          const p2Char = selectedCharId === 'kelly' ? 'alok' : 'kelly';
          const p2Outfit = selectedOutfitId === 'br_cyber' ? 'br_gold' : 'br_cyber';
          const p2Mesh = createBattleHero3D(p2Char, p2Outfit, 'bandana', getEquippedAxe(), 0xc084fc);
          worldGroup.add(p2Mesh.root);
          state.players.push({
            idx: 1, x: -17.5, z: 20.8, r: 0.85, speed: 11.4, facing: Math.PI * 0.75,
            chopCooldown: 0, axeSwing: 0, walkCycle: 0, stepTimer: 0, hidden: false, invuln: 1.6,
            dragVecX: 0, dragVecZ: 0, dragging: false, autoTargetTree: null,
            carriedLogs: [], mesh: p2Mesh
          });
        }

        btnP2Ai.classList.toggle('hidden', !state.twoPlayer);
        btnChopP2.classList.toggle('hidden', !state.twoPlayer);
        btnChopP2.classList.toggle('flex', state.twoPlayer);
        controlHelpText.textContent = state.twoPlayer
          ? 'P1 (हरा) और P2 (बैंगनी) को टिपकर खींचें • अलग-अलग काटें बटन • 🚚 ट्रक पर बेचें'
          : 'प्लेयर पर टिपकर खींचें • खाली जगह से कैमरा घुमाएं • बड़े घरों के पीछे छुपें';

        // 4. Fireflies
        const ffGeo = new THREE.SphereGeometry(0.11, 6, 6);
        const ffMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
        for (let i = 0; i < 42; i++) {
          const mesh = new THREE.Mesh(ffGeo, ffMat);
          const fx = (Math.random() - 0.5) * ZONE_RADIUS * 1.8;
          const fy = 0.8 + Math.random() * 4.5;
          const fz = (Math.random() - 0.5) * ZONE_RADIUS * 1.8;
          mesh.position.set(fx, fy, fz);
          worldGroup.add(mesh);
          state.fireflies.push({ mesh, baseY: fy, vx: (Math.random() - 0.5) * 1.4, vz: (Math.random() - 0.5) * 1.4, phase: Math.random() * 6 });
        }

        // 5. Hiding Bushes (12 bushes across the huge map!)
        for (let i = 0; i < 24; i++) {
          for (let tries = 0; tries < 50; tries++) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 5 + Math.random() * (ZONE_RADIUS - 7);
            const bx = Math.cos(ang) * rad;
            const bz = Math.sin(ang) * rad;
            if (dist2D(bx, bz, SELL_ZONE.x, SELL_ZONE.z) < 6) continue;
            if (dist2D(bx, bz, 24, -2) < 6) continue;
            if (state.houses.some(h => dist2D(bx, bz, h.x, h.z) < h.radius + 3.2)) continue;
            if (state.bushes.some(b => dist2D(bx, bz, b.x, b.z) < 8)) continue;
            const mesh = createBush3D(bx, bz);
            worldGroup.add(mesh);
            state.bushes.push({ x: bx, z: bz, r: 1.85, mesh });
            break;
          }
        }

        // 6. Trees across the huge map (26 trees including 4 Golden Trees!)
        const treeCount = Math.max(64, state.targetTrees + 48);
        for (let i = 0; i < treeCount; i++) {
          const kind = i < 9 ? 'golden' : (i % 2 === 0 ? 'pine' : 'normal');
          for (let tries = 0; tries < 70; tries++) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 4 + Math.random() * (ZONE_RADIUS - 5);
            const tx = Math.cos(ang) * rad;
            const tz = Math.sin(ang) * rad;
            if (dist2D(tx, tz, SELL_ZONE.x, SELL_ZONE.z) < 7) continue;
            if (dist2D(tx, tz, 24, -2) < 6.5) continue;
            if (dist2D(tx, tz, 0, 0) < 4) continue;
            if (state.houses.some(h => dist2D(tx, tz, h.x, h.z) < h.radius + 3.2)) continue;
            if (state.trees.some(t => dist2D(tx, tz, t.x, t.z) < 5.5)) continue;
            if (state.bushes.some(b => dist2D(tx, tz, b.x, b.z) < 3.6)) continue;
            const tObj = {
              x: tx, z: tz, trunkR: 0.72, kind,
              hp: kind === 'golden' ? 5 : 4,
              maxHp: kind === 'golden' ? 5 : 4,
              cut: false, inspectedByPolice: false,
              shake: 0, fallAnim: 0, fallAngle: Math.random() * 6, mesh: null
            };
            tObj.mesh = createTree3D(tx, tz, tObj, kind);
            worldGroup.add(tObj.mesh.root);
            state.trees.push(tObj);
            break;
          }
        }

        // 7. Patrolling Police Officers across the huge map (5 to 10 officers!)
        const policeCount = Math.min(16, 10 + levelNum);
        for (let i = 0; i < policeCount; i++) {
          let px = 0, pz = 0;
          for (let tries = 0; tries < 60; tries++) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 7 + Math.random() * (ZONE_RADIUS - 9);
            px = Math.cos(ang) * rad;
            pz = Math.sin(ang) * rad;
            if (dist2D(px, pz, SELL_ZONE.x, SELL_ZONE.z) < 14) continue;
            if (state.houses.some(h => dist2D(px, pz, h.x, h.z) < h.radius + 3)) continue;
            if (state.police.some(p => dist2D(px, pz, p.x, p.z) < 9)) continue;
            break;
          }
          const waypoints = [{ x: px, z: pz }];
          for (let w = 0; w < 3; w++) {
            const a = Math.random() * Math.PI * 2;
            const r = 6 + Math.random() * (ZONE_RADIUS - 8);
            waypoints.push({ x: Math.cos(a) * r, z: Math.sin(a) * r });
          }
          const visionRange = 9.5 + Math.min(4.0, levelNum * 0.5);
          const visionHalfAngle = 0.48;
          const mesh = createPolice3D(visionRange, visionHalfAngle);
          mesh.root.position.set(px, 0, pz);
          worldGroup.add(mesh.root);
          state.police.push({
            x: px, z: pz, r: 0.85, angle: Math.random() * 6,
            speed: 3.6 + Math.min(2.2, levelNum * 0.35),
            chaseSpeed: 5.8 + Math.min(2.4, levelNum * 0.4),
            visionRange, visionHalfAngle, waypoints, wpIndex: 1, waitTimer: 0,
            alert: 0, chasing: false, investigating: false, alertPlayed: false,
            lastSeenX: px, lastSeenZ: pz, walkCycle: Math.random() * 6, mesh
          });
        }

        updateHUD();
      }

      function spawnDroppedLogs(x, z, kind) {
        const count = kind === 'golden' ? 3 : (kind === 'pine' ? 3 : 2);
        const value = kind === 'golden' ? 35 : (kind === 'pine' ? 18 : 15);
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + Math.random();
          const lx = x + Math.cos(ang) * (1.1 + Math.random() * 0.6);
          const lz = z + Math.sin(ang) * (1.1 + Math.random() * 0.6);
          const mat = new THREE.MeshStandardMaterial({
            color: kind === 'golden' ? 0xfbbf24 : 0x78350f,
            emissive: kind === 'golden' ? 0x78350f : 0x000000,
            roughness: 0.75
          });
          const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.0, 8), mat);
          mesh.rotation.z = Math.PI / 2;
          mesh.rotation.y = Math.random() * Math.PI;
          mesh.position.set(lx, 0.2, lz);
          mesh.castShadow = true;
          worldGroup.add(mesh);
          state.logs.push({ x: lx, z: lz, golden: kind === 'golden', value, mesh, phase: Math.random() * 6 });
        }
      }

      function applyEquippedAxeToPlayers() {
        const axe = getEquippedAxe();
        state.players.forEach((pl) => {
          pl.mesh.handleMat.color.setHex(axe.handleColor);
          pl.mesh.bladeMat.color.setHex(axe.bladeColor);
          pl.mesh.bladeMat.emissive.setHex(axe.emissive);
        });
        if (lobbyCharMesh) {
          lobbyCharMesh.handleMat.color.setHex(axe.handleColor);
          lobbyCharMesh.bladeMat.color.setHex(axe.bladeColor);
          lobbyCharMesh.bladeMat.emissive.setHex(axe.emissive);
        }
        updateHUD();
      }

      function spawn3DParticles(x, y, z, count, isWood = false, isGolden = false) {
        const geo = new THREE.BoxGeometry(0.18, 0.12, 0.18);
        for (let i = 0; i < count; i++) {
          const color = isGolden
            ? 0xfde047
            : isWood
              ? (Math.random() > 0.5 ? 0xd97706 : 0xf59e0b)
              : [0x4ade80, 0x86efac, 0x22c55e, 0xfde047][Math.floor(Math.random() * 4)];
          const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
          mesh.position.set(x, y, z);
          particleGroup.add(mesh);
          const ang = Math.random() * Math.PI * 2;
          const spd = 1.8 + Math.random() * 3.5;
          state.particles.push({ mesh, vx: Math.cos(ang) * spd, vy: 2.5 + Math.random() * 3.2, vz: Math.sin(ang) * spd, life: 0.8 + Math.random() * 0.7 });
        }
      }

      // ==========================================
      // 6. SHOP, MODALS & EVENTS
      // ==========================================
      function renderShop() {
        shopCoins.textContent = `🪙 ₹${state.coins}`;
        shopList.innerHTML = '';
        AXES.forEach((axe) => {
          const isUnlocked = unlockedAxes.includes(axe.id);
          const isEquipped = equippedAxeId === axe.id;
          const canAfford = state.coins >= axe.price;
          const card = document.createElement('div');
          card.className = `flex items-center justify-between gap-3 p-3 rounded-xl border ${
            isEquipped ? 'bg-emerald-900/60 border-emerald-400/60' : 'bg-emerald-950/60 border-emerald-500/20'
          }`;
          const btnLabel = isEquipped ? 'चुनी हुई ✓' : isUnlocked ? 'इस्तेमाल करें' : `₹${axe.price} में खोलें`;
          const btnStyle = isEquipped
            ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/40'
            : isUnlocked
              ? 'bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold'
              : canAfford
                ? 'bg-amber-400 hover:bg-amber-300 text-amber-950 font-bold'
                : 'bg-slate-800/70 text-slate-400 border border-slate-600/40';

          card.innerHTML = `
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-11 h-11 rounded-xl bg-emerald-900/80 border border-emerald-400/30 flex items-center justify-center text-2xl shrink-0">${axe.icon}</div>
              <div class="min-w-0">
                <div class="font-bold text-sm text-emerald-100 truncate">${axe.name}</div>
                <div class="text-[11px] text-emerald-300/80">${axe.desc}</div>
              </div>
            </div>
            <button type="button" data-axe-id="${axe.id}" class="px-3.5 py-2 rounded-lg text-xs whitespace-nowrap transition active:scale-95 ${btnStyle}">
              ${btnLabel}
            </button>
          `;
          shopList.appendChild(card);
        });

        shopList.querySelectorAll('button[data-axe-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            audio.init();
            const id = btn.getAttribute('data-axe-id');
            const axe = AXES.find(a => a.id === id);
            if (!axe) return;
            if (unlockedAxes.includes(id)) {
              equippedAxeId = id;
              applyEquippedAxeToPlayers();
              persistProgress();
              audio.playCoin();
              renderShop();
              showToast(`${axe.icon} ${axe.name} चुन ली गई!`, 2.0);
            } else if (state.coins >= axe.price) {
              state.coins -= axe.price;
              unlockedAxes.push(id);
              equippedAxeId = id;
              applyEquippedAxeToPlayers();
              persistProgress();
              audio.playLevelUp();
              renderShop();
              showToast(`🎉 नई ${axe.name} खुल गई!`, 2.4);
            } else {
              showToast(`₹${axe.price - state.coins} और कमाएं (लकड़ी ट्रक पर बेचें)`, 2.0);
            }
          });
        });
      }

      function openShop() {
        audio.init();
        if (state.mode === 'shop') return;
        closeDrawer();
        state.prevModeBeforeShop = state.mode;
        state.mode = 'shop';
        renderShop();
        shopOverlay.classList.remove('hidden');
        shopOverlay.classList.add('flex');
      }

      function closeShop() {
        shopOverlay.classList.add('hidden');
        shopOverlay.classList.remove('flex');
        state.mode = state.prevModeBeforeShop;
      }

      function showModal(type) {
        modalOverlay.classList.remove('hidden');
        modalOverlay.classList.add('flex');
        modalStats.classList.add('hidden');
        modalStats.classList.remove('grid');

        if (type === 'paused') {
          modalIcon.textContent = '🍃';
          modalTitle.textContent = 'गेम पॉज़ है';
          modalDesc.textContent = 'तैयार होने पर खेल जारी रखें या लॉबी में जाकर हीरो व कपड़े बदलें।';
          btnPrimary.textContent = 'जारी रखें';
          btnSecondary.textContent = '👕 लॉबी / कपड़े बदलें';
        } else if (type === 'levelup') {
          modalIcon.textContent = '🏆🌳✨';
          modalTitle.textContent = `लेवल ${state.level} बूयाह!`;
          modalDesc.textContent = `शानदार! आपने बड़े मैप में पुलिस से बचकर सभी ${state.targetTrees} पेड़ काट लिए।`;
          statTotalTrees.textContent = String(state.totalTreesCut);
          statLevel.textContent = String(state.level);
          statCoins.textContent = `₹${state.coins}`;
          statBest.textContent = String(bestScore);
          modalStats.classList.remove('hidden');
          modalStats.classList.add('grid');
          btnPrimary.textContent = `लेवल ${state.level + 1} खेलें`;
          btnSecondary.textContent = '🪓 कुल्हाड़ी शॉप';
        } else if (type === 'gameover') {
          modalIcon.textContent = '👮🌲';
          modalTitle.textContent = 'पुलिस ने पकड़ लिया!';
          modalDesc.textContent = 'आपके कमाए हुए पैसे और खुली हुई कुल्हाड़ियाँ सुरक्षित हैं। फिर से प्रयास करें!';
          statTotalTrees.textContent = String(state.totalTreesCut);
          statLevel.textContent = String(state.level);
          statCoins.textContent = `₹${state.coins}`;
          statBest.textContent = String(bestScore);
          modalStats.classList.remove('hidden');
          modalStats.classList.add('grid');
          btnPrimary.textContent = 'फिर से खेलें';
          btnSecondary.textContent = '👕 लॉबी में जाएं';
        }
      }

      function hideModal() {
        modalOverlay.classList.add('hidden');
        modalOverlay.classList.remove('flex');
      }

      function startMatch(levelNum = 1) {
        audio.init();
        closeDrawer();
        if (levelNum === 1) {
          state.hearts = 3;
          state.totalTreesCut = 0;
        }
        lobbyGroup.visible = false;
        lobbySpot.visible = false;
        worldGroup.visible = true;
        lobbyOverlay.classList.add('hidden');
        minimapWrap.classList.remove('hidden');
        ingameRightHud.classList.remove('hidden');
        ingameBottom.classList.remove('hidden');
        hideModal();
        buildLevel(levelNum);
        state.mode = 'playing';
        showToast('बड़े घरों के बीच से निकलकर पेड़ काटें और 🚚 ट्रक पर बेचें!', 3.2);
      }

      tabChar.addEventListener('click', () => openDrawer('char'));
      tabOutfit.addEventListener('click', () => openDrawer('outfit'));
      tabHat.addEventListener('click', () => openDrawer('hat'));
      btnCloseDrawer.addEventListener('click', closeDrawer);

      btnMode1P.addEventListener('click', () => { state.twoPlayer = false; updateModeButtons(); });
      btnMode2P.addEventListener('click', () => { state.twoPlayer = true; updateModeButtons(); });
      btnLobbyShop.addEventListener('click', openShop);
      const btnLoadGlb = document.getElementById('btn-load-glb');
      const glbFileInput = document.getElementById('glb-file-input');
      btnLoadGlb.addEventListener('click', () => { audio.init(); glbFileInput.click(); });
      glbFileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file || typeof THREE.GLTFLoader === 'undefined') {
          showToast('कृपया .glb या .gltf 3D फाइल चुनें', 2.4);
          return;
        }
        const url = URL.createObjectURL(file);
        const loader = new THREE.GLTFLoader();
        loader.load(url, (gltf) => {
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          box.getSize(size);
          const scale = 2.4 / Math.max(0.01, size.y);
          model.scale.setScalar(scale);
          box.setFromObject(model);
          model.position.y -= box.min.y;
          customGlbTemplate = model;
          URL.revokeObjectURL(url);
          rebuildLobbyCharacter();
          audio.playLevelUp();
          showToast('🎉 आपका असली 3D मॉडल (.glb) गेम में लग गया!', 3.0);
        }, undefined, () => {
          URL.revokeObjectURL(url);
          showToast('यह फाइल लोड नहीं हो सकी — सही .glb फाइल चुनें', 2.6);
        });
      });
      btnLobbyStart.addEventListener('click', () => startMatch(1));

      btnShop.addEventListener('click', () => { state.mode === 'shop' ? closeShop() : openShop(); });
      btnCloseShop.addEventListener('click', closeShop);

      btnWeather.addEventListener('click', () => {
        audio.init();
        state.isRaining = !state.isRaining;
        rainMesh.visible = state.isRaining;
        audio.setRain(state.isRaining);
        showToast(state.isRaining ? '🌧️ 4D शांत बारिश शुरू हुई' : '☀️ मौसम साफ हुआ', 1.8);
      });

      btnSound.addEventListener('click', () => {
        audio.init();
        audio.setMuted(!audio.muted, state.isRaining);
        btnSound.textContent = audio.muted ? '🔇' : '🔊';
      });

      btnPause.addEventListener('click', () => {
        if (state.mode === 'playing') { state.mode = 'paused'; showModal('paused'); }
        else if (state.mode === 'paused') { state.mode = 'playing'; hideModal(); }
        else if (state.mode === 'lobby') { startMatch(1); }
      });

      btnCamLeft.addEventListener('click', () => { state.camYaw -= 0.55; });
      btnCamRight.addEventListener('click', () => { state.camYaw += 0.55; });
      btnCamReset.addEventListener('click', () => { state.camYaw = 0; state.camPitch = 0.58; state.camDist = 17.5; });

      btnP2Ai.addEventListener('click', () => {
        state.p2AiAssist = !state.p2AiAssist;
        btnP2Ai.textContent = state.p2AiAssist ? '🤝 P2 ऑटो-साथी: चालू' : '🤝 P2 ऑटो-साथी: बंद';
      });

      btnPrimary.addEventListener('click', () => {
        audio.init();
        if (state.mode === 'paused') { state.mode = 'playing'; hideModal(); }
        else if (state.mode === 'levelup') { startMatch(state.level + 1); }
        else if (state.mode === 'gameover') { startMatch(1); }
      });

      btnSecondary.addEventListener('click', () => {
        if (state.mode === 'levelup') { hideModal(); openShop(); }
        else { enterLobby(); }
      });

      const bindHold = (el, setter) => {
        const down = (e) => { e.preventDefault(); audio.init(); setter(true); };
        const up = (e) => { e.preventDefault(); setter(false); };
        el.addEventListener('pointerdown', down);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointerleave', up);
        el.addEventListener('pointercancel', up);
      };
      bindHold(btnChop, (v) => { chopButtonHeld = v; });
      bindHold(btnChopP2, (v) => { chopP2ButtonHeld = v; });
      const btnSprint = document.getElementById('btn-sprint');
      bindHold(btnSprint, (v) => { sprintButtonHeld = v; });
      const btnFullscreen = document.getElementById('btn-fullscreen');
      btnFullscreen.addEventListener('click', () => {
        const wrap = document.getElementById('game-wrapper');
        try {
          if (!document.fullscreenElement && wrap.requestFullscreen) {
            wrap.requestFullscreen().catch(() => {});
          } else if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
          }
        } catch (err) {}
      });
      document.addEventListener('fullscreenchange', () => setTimeout(resizeCanvas, 80));

      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) e.preventDefault();
        keys[e.key.toLowerCase()] = true;
        if (e.code === 'Space') keys['space'] = true;
        if (e.key === 'Escape') {
          if (state.mode === 'shop') closeShop();
          else if (state.mode === 'playing' || state.mode === 'paused') btnPause.click();
        }
      });
      window.addEventListener('keyup', (e) => {
        keys[e.key.toLowerCase()] = false;
        if (e.code === 'Space') keys['space'] = false;
      });

      canvas.addEventListener('wheel', (e) => {
        if (state.mode !== 'playing') return;
        e.preventDefault();
        state.camDist = clamp(state.camDist + e.deltaY * 0.012, 10, 32);
      }, { passive: false });

      function findPlayerAtScreen(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        let best = null;
        let bestDist = 86;
        for (const pl of state.players) {
          const v = new THREE.Vector3(pl.x, 1.15, pl.z);
          v.project(camera);
          const sx = rect.left + (v.x * 0.5 + 0.5) * rect.width;
          const sy = rect.top + (-v.y * 0.5 + 0.5) * rect.height;
          const d = Math.hypot(clientX - sx, clientY - sy);
          if (d < bestDist) { bestDist = d; best = pl; }
        }
        return best;
      }

      canvas.addEventListener('pointerdown', (e) => {
        audio.init();
        canvas.setPointerCapture(e.pointerId);

        if (state.mode === 'lobby') {
          activePointers.set(e.pointerId, { type: 'lobby-spin', lastX: e.clientX, lastY: e.clientY });
          return;
        }
        if (state.mode !== 'playing') return;

        const hitPlayer = findPlayerAtScreen(e.clientX, e.clientY);
        if (hitPlayer) {
          hitPlayer.dragging = true;
          hitPlayer.autoTargetTree = null;
          state.cinemaTimer = 0;
          activePointers.set(e.pointerId, { type: 'player-drag', player: hitPlayer, startX: e.clientX, startY: e.clientY });
          return;
        }

        activePointers.set(e.pointerId, { type: 'camera-orbit', startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: 0 });
      });

      canvas.addEventListener('pointermove', (e) => {
        const info = activePointers.get(e.pointerId);
        if (!info) return;

        if (info.type === 'lobby-spin') {
          state.lobbyRotY += (e.clientX - info.lastX) * 0.012;
          info.lastX = e.clientX;
          return;
        }

        if (info.type === 'player-drag') {
          const dx = e.clientX - info.startX;
          const dy = e.clientY - info.startY;
          const mag = Math.hypot(dx, dy);
          if (mag > 8) {
            const scale = Math.min(1, mag / 55);
            const screenRightX = Math.cos(state.camYaw);
            const screenRightZ = -Math.sin(state.camYaw);
            const screenForwardX = -Math.sin(state.camYaw);
            const screenForwardZ = -Math.cos(state.camYaw);
            const nx = dx / mag;
            const ny = -dy / mag;
            info.player.dragVecX = (screenRightX * nx + screenForwardX * ny) * scale;
            info.player.dragVecZ = (screenRightZ * nx + screenForwardZ * ny) * scale;
          } else {
            info.player.dragVecX = 0;
            info.player.dragVecZ = 0;
          }
          return;
        }

        if (info.type === 'camera-orbit') {
          const dx = e.clientX - info.lastX;
          const dy = e.clientY - info.lastY;
          info.moved += Math.hypot(dx, dy);
          info.lastX = e.clientX;
          info.lastY = e.clientY;
          state.camYaw -= dx * 0.0085;
          state.camPitch = clamp(state.camPitch + dy * 0.006, 0.25, 1.18);
          state.cinemaTimer = 0;
        }
      });

      const endPointer = (e) => {
        const info = activePointers.get(e.pointerId);
        if (!info) return;
        activePointers.delete(e.pointerId);

        if (info.type === 'player-drag') {
          info.player.dragging = false;
          info.player.dragVecX = 0;
          info.player.dragVecZ = 0;
          return;
        }

        if (info.type === 'camera-orbit' && info.moved < 10 && state.mode === 'playing') {
          const rect = canvas.getBoundingClientRect();
          pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointerNDC, camera);
          const clickables = [];
          for (const t of state.trees) {
            if (!t.cut && t.mesh) clickables.push(...t.mesh.clickables);
          }
          const hits = raycaster.intersectObjects(clickables, false);
          if (hits.length > 0 && hits[0].object.userData.treeRef && state.players[0]) {
            state.players[0].autoTargetTree = hits[0].object.userData.treeRef;
            showToast('🎬 4D पेड़ कटाई वीडियो शुरू हो रहा है...', 1.6);
          }
        }
      };

      canvas.addEventListener('pointerup', endPointer);
      canvas.addEventListener('pointercancel', endPointer);

      // ==========================================
      // 7. MINI-MAP (SHOWS BIG HOUSES, TRUCK, TREES, POLICE)
      // ==========================================
      function drawMiniMap() {
        const w = minimapCanvas.width;
        const h = minimapCanvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const scale = (w * 0.45) / ZONE_RADIUS;

        minimapCtx.clearRect(0, 0, w, h);
        minimapCtx.fillStyle = '#071c14';
        minimapCtx.fillRect(0, 0, w, h);

        minimapCtx.strokeStyle = 'rgba(74, 222, 128, 0.75)';
        minimapCtx.lineWidth = 2;
        minimapCtx.beginPath();
        minimapCtx.arc(cx, cy, ZONE_RADIUS * scale, 0, Math.PI * 2);
        minimapCtx.stroke();

        // Big Houses on Mini-Map (tan/slate blocks)
        minimapCtx.fillStyle = '#cbd5e1';
        for (const hs of state.houses) {
          const rw = Math.max(6, hs.w * scale);
          const rd = Math.max(5, hs.d * scale);
          minimapCtx.fillRect(cx + hs.x * scale - rw / 2, cy + hs.z * scale - rd / 2, rw, rd);
        }

        // 3 Sell Truck Zones (Golden Squares)
        minimapCtx.fillStyle = '#fbbf24';
        for (const sz of SELL_ZONES) {
          minimapCtx.fillRect(cx + sz.x * scale - 3.5, cy + sz.z * scale - 3.5, 7, 7);
        }

        // Bushes
        minimapCtx.fillStyle = 'rgba(16, 185, 129, 0.4)';
        for (const b of state.bushes) {
          minimapCtx.beginPath();
          minimapCtx.arc(cx + b.x * scale, cy + b.z * scale, 2.5, 0, Math.PI * 2);
          minimapCtx.fill();
        }

        // Trees
        for (const t of state.trees) {
          minimapCtx.fillStyle = t.cut ? 'rgba(120, 53, 15, 0.5)' : (t.kind === 'golden' ? '#fde047' : '#4ade80');
          minimapCtx.beginPath();
          minimapCtx.arc(cx + t.x * scale, cy + t.z * scale, t.cut ? 1.8 : (t.kind === 'golden' ? 3.5 : 2.6), 0, Math.PI * 2);
          minimapCtx.fill();
        }

        // Police
        for (const cop of state.police) {
          minimapCtx.fillStyle = cop.chasing ? '#ef4444' : (cop.investigating ? '#fb923c' : '#fbbf24');
          minimapCtx.beginPath();
          minimapCtx.arc(cx + cop.x * scale, cy + cop.z * scale, 3.2, 0, Math.PI * 2);
          minimapCtx.fill();
        }

        // Players
        state.players.forEach((pl, idx) => {
          minimapCtx.fillStyle = idx === 0 ? '#22d3ee' : '#c084fc';
          minimapCtx.strokeStyle = '#ffffff';
          minimapCtx.lineWidth = 1.5;
          minimapCtx.beginPath();
          minimapCtx.arc(cx + pl.x * scale, cy + pl.z * scale, 4, 0, Math.PI * 2);
          minimapCtx.fill();
          minimapCtx.stroke();
        });
      }

      // ==========================================
      // 8. CORE GAMEPLAY LOOP
      // ==========================================
      function findNearestTree(x, z, maxDist) {
        let best = null;
        let bestD = maxDist;
        for (const t of state.trees) {
          if (t.cut) continue;
          const d = dist2D(x, z, t.x, t.z);
          if (d < bestD) { bestD = d; best = t; }
        }
        return best;
      }

      function performChopOnTree(pl, tree, triggerCinema) {
        const axe = getEquippedAxe();
        pl.facing = Math.atan2(tree.x - pl.x, tree.z - pl.z);
        pl.chopCooldown = axe.cooldown;
        pl.axeSwing = 1;
        tree.hp -= axe.power;
        tree.shake = 1;
        state.camShake = 0.22;

        tree.mesh.notchRing.visible = true;
        const dmgPct = clamp(1 - tree.hp / tree.maxHp, 0.2, 1);
        tree.mesh.notchRing.scale.set(1 - dmgPct * 0.25, 1 + dmgPct * 0.5, 1 - dmgPct * 0.25);

        if (triggerCinema) {
          state.cinemaTree = tree;
          state.cinemaPlayerIdx = pl.idx;
          state.cinemaTimer = 2.0;
        }

        spawn3DParticles(tree.x, 1.5, tree.z, 6, true, tree.kind === 'golden');
        spawn3DParticles(tree.x, 3.2, tree.z, 7, false, tree.kind === 'golden');

        if (tree.hp <= 0) {
          tree.cut = true;
          tree.fallAnim = 0.01;
          pl.autoTargetTree = null;
          state.treesCutThisLevel += 1;
          state.totalTreesCut += 1;

          const instantBonus = tree.kind === 'golden' ? 30 : 10;
          state.coins += instantBonus;
          if (state.totalTreesCut > bestScore) bestScore = state.totalTreesCut;
          persistProgress();
          updateHUD();

          audio.playTreeFall();
          spawnDroppedLogs(tree.x, tree.z, tree.kind);
          spawn3DParticles(tree.x, 2.8, tree.z, 24, false, tree.kind === 'golden');
          spawnFloatingText(tree.x, 2.6, tree.z, tree.kind === 'golden' ? `✨ गोल्डन पेड़! +₹${instantBonus}` : `🪵 लट्ठे गिरे! +₹${instantBonus}`, '#fde047');

          if (triggerCinema) state.cinemaTimer = 1.5;

          if (state.treesCutThisLevel >= state.targetTrees) {
            audio.playLevelUp();
            state.mode = 'levelup';
            showModal('levelup');
          } else {
            showToast('🪵 लट्ठे उठाकर 🚚 ट्रक पर ले जाएं और ज़्यादा पैसे कमाएं!', 2.4);
          }
        } else {
          audio.playChop();
        }
      }

      function update4DAtmosphere(dt) {
        const cycle = (state.time * 0.04) % (Math.PI * 2);
        const dayFactor = state.mode === 'lobby' ? 0.88 : (0.5 + 0.5 * Math.sin(cycle));
        const bgDay = new THREE.Color(0x163d2d);
        const bgNight = new THREE.Color(0x07141a);
        const bgColor = bgNight.clone().lerp(bgDay, dayFactor);
        scene.background.copy(bgColor);
        scene.fog.color.copy(bgColor);
        sunLight.intensity = 0.55 + dayFactor * 0.85;
        hemiLight.intensity = 0.55 + dayFactor * 0.45;

        const timeLabel = dayFactor > 0.68 ? '☀️ सुनहरी धूप' : dayFactor > 0.32 ? '🌅 शांत शाम' : '🌙 चाँदनी रात';
        hudEnv.textContent = `${timeLabel}${state.isRaining ? ' • 🌧️ बारिश' : ''} • बड़ा मैप`;

        if (state.isRaining && rainMesh) {
          const pos = rainMesh.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            let y = pos.getY(i) - 18 * dt;
            if (y < 0) y = 22;
            pos.setY(i, y);
          }
          pos.needsUpdate = true;
        }
      }

      function update(dt) {
        state.time += dt;
        update4DAtmosphere(dt);

        if (state.toastTimer > 0) {
          state.toastTimer -= dt;
          if (state.toastTimer <= 0) toastBanner.style.opacity = '0';
        }

        if (state.mode === 'lobby' || (state.mode === 'shop' && state.prevModeBeforeShop === 'lobby')) {
          if (lobbyCharMesh) {
            state.lobbyRotY += dt * 0.22;
            lobbyCharMesh.root.rotation.y = state.lobbyRotY;
            lobbyCharMesh.bodyWrap.position.y = Math.sin(state.time * 2.4) * 0.025;
            lobbyCharMesh.leftArm.rotation.z = 0.1 + Math.sin(state.time * 1.8) * 0.03;
            lobbyCharMesh.rightArm.rotation.x = -0.25 + Math.sin(state.time * 2.0) * 0.04;
          }
          const isPortrait = camera.aspect < 0.85;
          camera.position.set(0, 2.0, isPortrait ? 6.7 : 5.2);
          camera.lookAt(0, 1.5, 0);
          return;
        }

        for (const f of state.fireflies) {
          f.mesh.position.x += f.vx * dt;
          f.mesh.position.z += f.vz * dt;
          f.mesh.position.y = f.baseY + Math.sin(state.time * 2.2 + f.phase) * 0.45;
          if (Math.abs(f.mesh.position.x) > ZONE_RADIUS) f.vx *= -1;
          if (Math.abs(f.mesh.position.z) > ZONE_RADIUS) f.vz *= -1;
        }

        for (let i = state.particles.length - 1; i >= 0; i--) {
          const pt = state.particles[i];
          pt.mesh.position.x += pt.vx * dt;
          pt.mesh.position.y += pt.vy * dt;
          pt.mesh.position.z += pt.vz * dt;
          pt.vy -= 8.5 * dt;
          pt.life -= dt;
          if (pt.life <= 0 || pt.mesh.position.y < 0.05) {
            particleGroup.remove(pt.mesh);
            state.particles.splice(i, 1);
          }
        }

        const cinemaActive = state.cinemaTimer > 0 && state.cinemaTree && state.mode === 'playing';
        cinemaTop.style.height = cinemaActive ? '34px' : '0px';
        cinemaBottom.style.height = cinemaActive ? '24px' : '0px';

        if (state.mode !== 'playing') return;

        if (state.cinemaTimer > 0) state.cinemaTimer = Math.max(0, state.cinemaTimer - dt);
        if (state.camShake > 0) state.camShake = Math.max(0, state.camShake - dt * 1.4);

        const screenRightX = Math.cos(state.camYaw);
        const screenRightZ = -Math.sin(state.camYaw);
        const screenForwardX = -Math.sin(state.camYaw);
        const screenForwardZ = -Math.cos(state.camYaw);

        for (const lg of state.logs) {
          lg.mesh.position.y = 0.22 + Math.sin(state.time * 3.5 + lg.phase) * 0.06;
        }

        let anyHidden = false;
        for (const pl of state.players) {
          if (pl.invuln > 0) pl.invuln -= dt;
          if (pl.chopCooldown > 0) pl.chopCooldown -= dt;
          if (pl.axeSwing > 0) pl.axeSwing = Math.max(0, pl.axeSwing - dt * 4.8);

          let mx = 0, mz = 0;
          let kRight = 0, kFwd = 0;
          if (pl.idx === 0) {
            if (keys['d'] || (!state.twoPlayer && keys['arrowright'])) kRight += 1;
            if (keys['a'] || (!state.twoPlayer && keys['arrowleft'])) kRight -= 1;
            if (keys['w'] || (!state.twoPlayer && keys['arrowup'])) kFwd += 1;
            if (keys['s'] || (!state.twoPlayer && keys['arrowdown'])) kFwd -= 1;
          } else if (pl.idx === 1) {
            if (keys['arrowright']) kRight += 1;
            if (keys['arrowleft']) kRight -= 1;
            if (keys['arrowup']) kFwd += 1;
            if (keys['arrowdown']) kFwd -= 1;
          }

          if (kRight !== 0 || kFwd !== 0) {
            mx += screenRightX * kRight + screenForwardX * kFwd;
            mz += screenRightZ * kRight + screenForwardZ * kFwd;
            pl.autoTargetTree = null;
          }
          if (pl.dragging) { mx += pl.dragVecX; mz += pl.dragVecZ; }

          if (pl.idx === 1 && state.p2AiAssist && mx === 0 && mz === 0) {
            const nt = findNearestTree(pl.x, pl.z, 55);
            if (nt) {
              const d = dist2D(pl.x, pl.z, nt.x, nt.z);
              if (d > 2.2) { mx = (nt.x - pl.x) / d; mz = (nt.z - pl.z) / d; }
              else if (pl.chopCooldown <= 0) performChopOnTree(pl, nt, false);
            }
          }

          if (mx === 0 && mz === 0 && pl.autoTargetTree && !pl.autoTargetTree.cut) {
            const dTree = dist2D(pl.x, pl.z, pl.autoTargetTree.x, pl.autoTargetTree.z);
            if (dTree > 2.15) {
              mx = (pl.autoTargetTree.x - pl.x) / dTree;
              mz = (pl.autoTargetTree.z - pl.z) / dTree;
            } else if (pl.chopCooldown <= 0) {
              performChopOnTree(pl, pl.autoTargetTree, true);
            }
          }

          const isSprinting = keys['shift'] || sprintButtonHeld;
          const activeSpeed = isSprinting ? pl.speed * 1.55 : pl.speed;
          const mag = Math.hypot(mx, mz);
          const targetVx = mag > 0.08 ? (mx / (mag > 1 ? mag : 1)) * activeSpeed : 0;
          const targetVz = mag > 0.08 ? (mz / (mag > 1 ? mag : 1)) * activeSpeed : 0;
          pl.vx = (pl.vx || 0) + (targetVx - (pl.vx || 0)) * Math.min(1, dt * 12);
          pl.vz = (pl.vz || 0) + (targetVz - (pl.vz || 0)) * Math.min(1, dt * 12);
          const curSpd = Math.hypot(pl.vx, pl.vz);

          if (curSpd > 0.25) {
            let nx = pl.x + pl.vx * dt;
            let nz = pl.z + pl.vz * dt;
            const rad = Math.hypot(nx, nz);
            if (rad > ZONE_RADIUS - 0.6) {
              nx = (nx / rad) * (ZONE_RADIUS - 0.6);
              nz = (nz / rad) * (ZONE_RADIUS - 0.6);
            }
            const targetFace = Math.atan2(pl.vx, pl.vz);
            pl.facing += angleDiff(pl.facing, targetFace) * Math.min(1, dt * 14);
            pl.walkCycle += dt * (isSprinting ? 16 : 11);
            pl.stepTimer -= dt;
            if (pl.stepTimer <= 0 && pl.idx === 0) {
              audio.playFootstep();
              pl.stepTimer = 0.34;
            }

            // Collide with Trees
            for (const t of state.trees) {
              if (t.cut) continue;
              const d = dist2D(nx, nz, t.x, t.z);
              const minD = pl.r + t.trunkR;
              if (d < minD && d > 0.001) {
                nx = t.x + ((nx - t.x) / d) * minD;
                nz = t.z + ((nz - t.z) / d) * minD;
              }
            }

            // Enterable House Wall Collision (Solid back/left/right walls + OPEN FRONT DOORWAY!)
            for (const h of state.houses) {
              const rx = nx - h.x;
              const rz = nz - h.z;
              const pad = pl.r + 0.25;
              const inOuterX = Math.abs(rx) < h.hw + pad;
              const inOuterZ = Math.abs(rz) < h.hd + pad;
              if (inOuterX && inOuterZ) {
                const prevRx = pl.x - h.x;
                const prevRz = pl.z - h.z;
                const wasInside = Math.abs(prevRx) < h.hw - 0.15 && Math.abs(prevRz) < h.hd - 0.15;
                const inDoorX = Math.abs(rx) < (h.doorW * 0.5 - pl.r * 0.35);

                if (wasInside) {
                  // Keep inside left/right/back walls; allow exiting through front doorway!
                  if (rx < -h.hw + pad) nx = h.x - h.hw + pad;
                  if (rx > h.hw - pad) nx = h.x + h.hw - pad;
                  if (rz < -h.hd + pad) nz = h.z - h.hd + pad;
                  if (rz > h.hd - pad && !inDoorX) nz = h.z + h.hd - pad;
                } else {
                  // Outside: allow entering smoothly through front doorway!
                  if (prevRz >= h.hd - 0.2 && inDoorX) {
                    // Walking straight through doorway — allowed!
                  } else {
                    const penL = Math.abs((h.x - h.hw - pad) - nx);
                    const penR = Math.abs((h.x + h.hw + pad) - nx);
                    const penB = Math.abs((h.z - h.hd - pad) - nz);
                    const penF = Math.abs((h.z + h.hd + pad) - nz);
                    const minP = Math.min(penL, penR, penB, penF);
                    if (minP === penL) nx = h.x - h.hw - pad;
                    else if (minP === penR) nx = h.x + h.hw + pad;
                    else if (minP === penB) nz = h.z - h.hd - pad;
                    else nz = h.z + h.hd + pad;
                  }
                }
              }
            }

            pl.x = nx;
            pl.z = nz;
          } else {
            pl.walkCycle = 0;
          }

          // Pick up nearby logs
          for (let i = state.logs.length - 1; i >= 0; i--) {
            const lg = state.logs[i];
            if (pl.carriedLogs.length < MAX_CARRY && dist2D(pl.x, pl.z, lg.x, lg.z) < 1.65) {
              pl.carriedLogs.push({ golden: lg.golden, value: lg.value });
              worldGroup.remove(lg.mesh);
              state.logs.splice(i, 1);
              syncPlayerBackLogs(pl);
              audio.playPickup();
              updateHUD();
              spawnFloatingText(pl.x, 2.3, pl.z, lg.golden ? '✨ गोल्डन लट्ठा +1' : '🪵 लट्ठा +1', '#a7f3d0');
            }
          }

          // Sell at ANY of the 3 Truck Zones across the 10x map!
          if (pl.carriedLogs.length > 0) {
            const activeTruck = SELL_ZONES.find(sz => dist2D(pl.x, pl.z, sz.x, sz.z) < sz.r);
            if (activeTruck) {
              const axe = getEquippedAxe();
              let totalEarned = 0;
              pl.carriedLogs.forEach(l => { totalEarned += l.value + axe.bonusCoins; });
              pl.carriedLogs = [];
              syncPlayerBackLogs(pl);
              state.coins += totalEarned;
              persistProgress();
              updateHUD();
              audio.playCoin();
              spawnFloatingText(activeTruck.x, 2.6, activeTruck.z, `🚚 बिका! +₹${totalEarned}`, '#fbbf24');
              showToast(`🪙 ट्रक पर लकड़ी बिकी — +₹${totalEarned} मिले!`, 2.0);
            }
          }

          pl.mesh.root.position.set(pl.x, 0, pl.z);
          pl.mesh.root.rotation.y = pl.facing;
          pl.mesh.dirArrow.visible = pl.dragging && mag > 0.1;

          const legSwing = Math.sin(pl.walkCycle) * 0.55;
          pl.mesh.leftLeg.rotation.x = legSwing;
          pl.mesh.rightLeg.rotation.x = -legSwing;
          pl.mesh.leftArm.rotation.x = -legSwing * 0.6;
          if (pl.axeSwing > 0) pl.mesh.rightArm.rotation.x = -2.1 + Math.sin(pl.axeSwing * Math.PI) * 2.5;
          else pl.mesh.rightArm.rotation.x = legSwing * 0.45 - 0.25;
          pl.mesh.root.visible = !(pl.invuln > 0 && Math.floor(state.time * 12) % 2 === 0);

          const inBush = state.bushes.some(b => dist2D(pl.x, pl.z, b.x, b.z) < b.r);
          pl.insideHouse = state.houses.some(h => Math.abs(pl.x - h.x) < h.hw - 0.1 && Math.abs(pl.z - h.z) < h.hd - 0.1);
          pl.hidden = inBush || pl.insideHouse;
          if (pl.hidden) anyHidden = true;

          const wantsChop = pl.idx === 0 ? (keys['space'] || keys['e'] || chopButtonHeld) : (keys['enter'] || chopP2ButtonHeld);
          const nearT = findNearestTree(pl.x, pl.z, 2.85);
          if (nearT && wantsChop && pl.chopCooldown <= 0) performChopOnTree(pl, nearT, pl.idx === 0);
        }
        const anyInsideHouse = state.players.some(pl => pl.insideHouse);
        hiddenBadge.textContent = anyInsideHouse ? '🏠 घर के अंदर सुरक्षित' : '🌿 झाड़ी में छुपे हैं';
        hiddenBadge.classList.toggle('hidden', !anyHidden);
        // Auto-hide house roof when any player walks inside so interior is 100% visible!
        for (const h of state.houses) {
          const occupied = state.players.some(pl => Math.abs(pl.x - h.x) < h.hw + 0.3 && Math.abs(pl.z - h.z) < h.hd + 0.3);
          h.roofGroup.visible = !occupied;
        }

        for (const t of state.trees) {
          if (t.cut) {
            t.mesh.ringMat.opacity = 0;
            if (t.fallAnim > 0 && t.fallAnim < 1) {
              t.fallAnim = Math.min(1, t.fallAnim + dt * 1.15);
              t.mesh.upper.rotation.z = t.fallAnim * (Math.PI / 2.1);
              t.mesh.upper.rotation.y = t.fallAngle;
              if (t.fallAnim >= 1) t.mesh.upper.visible = false;
            }
          } else {
            const nearAny = state.players.some(pl => dist2D(pl.x, pl.z, t.x, t.z) < 2.9 || pl.autoTargetTree === t);
            t.mesh.ringMat.opacity = nearAny ? 0.78 : (t.kind === 'golden' ? 0.42 : (t.hp < t.maxHp ? 0.4 : 0));
            if (t.shake > 0) {
              t.shake = Math.max(0, t.shake - dt * 5);
              t.mesh.upper.rotation.z = Math.sin(state.time * 50) * t.shake * 0.12;
            } else {
              t.mesh.upper.rotation.z = Math.sin(state.time * 1.5 + t.x) * 0.025;
            }
          }
        }

        // Smart Police AI with House Avoidance
        for (const cop of state.police) {
          let spottedPlayer = null;
          for (const pl of state.players) {
            if (pl.hidden || pl.invuln > 0) continue;
            const dToP = dist2D(cop.x, cop.z, pl.x, pl.z);
            const angToP = Math.atan2(pl.x - cop.x, pl.z - cop.z);
            const inCone = dToP < cop.visionRange && Math.abs(angleDiff(cop.angle, angToP)) < cop.visionHalfAngle;
            const heard = pl.axeSwing > 0.5 && dToP < 5.2;
            if (inCone || heard) { spottedPlayer = pl; break; }
          }

          if (spottedPlayer) {
            cop.alert = Math.min(1, cop.alert + dt * 2.2);
            cop.lastSeenX = spottedPlayer.x;
            cop.lastSeenZ = spottedPlayer.z;
            if (cop.alert >= 0.42 && !cop.chasing) {
              cop.chasing = true;
              cop.investigating = false;
              if (!cop.alertPlayed) {
                audio.playWhistle();
                cop.alertPlayed = true;
                state.cinemaTimer = 0;
                spawnFloatingText(cop.x, 3.0, cop.z, '🚨 सीटी! पुलिस अलर्ट!', '#f87171');
                showToast('👮 पुलिस ने सीटी बजाई! बड़े घर या झाड़ी के पीछे छुपें', 2.2);
                for (const other of state.police) {
                  if (other !== cop && !other.chasing && dist2D(cop.x, cop.z, other.x, other.z) < 15) {
                    other.investigating = true;
                    other.lastSeenX = spottedPlayer.x;
                    other.lastSeenZ = spottedPlayer.z;
                    other.alert = 0.35;
                  }
                }
              }
            }
          } else {
            cop.alert = Math.max(0, cop.alert - dt * 0.5);
            if (cop.alert <= 0.05) { cop.chasing = false; cop.alertPlayed = false; }

            if (!cop.chasing && !cop.investigating) {
              for (const t of state.trees) {
                if (t.cut && !t.inspectedByPolice) {
                  const dtStump = dist2D(cop.x, cop.z, t.x, t.z);
                  const angStump = Math.atan2(t.x - cop.x, t.z - cop.z);
                  if (dtStump < cop.visionRange * 0.9 && Math.abs(angleDiff(cop.angle, angStump)) < cop.visionHalfAngle) {
                    t.inspectedByPolice = true;
                    cop.investigating = true;
                    cop.lastSeenX = t.x;
                    cop.lastSeenZ = t.z;
                    cop.alert = 0.3;
                    spawnFloatingText(cop.x, 2.9, cop.z, '❓ कटा पेड़ देखा!', '#fb923c');
                    break;
                  }
                }
              }
            }
          }

          let tx, tz, spd;
          if (cop.chasing || cop.investigating) {
            tx = cop.lastSeenX; tz = cop.lastSeenZ;
            spd = cop.chasing ? cop.chaseSpeed : cop.speed * 1.25;
            if (dist2D(cop.x, cop.z, tx, tz) < 0.9) {
              cop.chasing = false;
              cop.investigating = false;
              cop.waitTimer = 1.0;
            }
          } else {
            const wp = cop.waypoints[cop.wpIndex];
            tx = wp.x; tz = wp.z; spd = cop.speed;
            if (dist2D(cop.x, cop.z, tx, tz) < 1.0) {
              if (cop.waitTimer <= 0) cop.waitTimer = 0.9 + Math.random() * 1.1;
              else {
                cop.waitTimer -= dt;
                if (cop.waitTimer <= 0) cop.wpIndex = (cop.wpIndex + 1) % cop.waypoints.length;
              }
            }
          }

          if (cop.chasing || cop.investigating || cop.waitTimer <= 0) {
            const desiredAngle = Math.atan2(tx - cop.x, tz - cop.z);
            cop.angle += angleDiff(cop.angle, desiredAngle) * Math.min(1, dt * 6);
            let cx = clamp(cop.x + Math.sin(cop.angle) * spd * dt, -ZONE_RADIUS, ZONE_RADIUS);
            let cz = clamp(cop.z + Math.cos(cop.angle) * spd * dt, -ZONE_RADIUS, ZONE_RADIUS);
            for (const h of state.houses) {
              const d = dist2D(cx, cz, h.x, h.z);
              const minD = cop.r + h.radius;
              if (d < minD && d > 0.001) {
                cx = h.x + ((cx - h.x) / d) * minD;
                cz = h.z + ((cz - h.z) / d) * minD;
              }
            }
            cop.x = cx; cop.z = cz;
            cop.walkCycle += dt * (cop.chasing ? 12 : 7);
          }

          cop.mesh.root.position.set(cop.x, 0, cop.z);
          cop.mesh.root.rotation.y = cop.angle;
          const cSwing = Math.sin(cop.walkCycle) * 0.48;
          cop.mesh.leftLeg.rotation.x = cSwing;
          cop.mesh.rightLeg.rotation.x = -cSwing;
          cop.mesh.alertDot.visible = cop.alert > 0.18 || cop.investigating;
          if (cop.chasing) {
            cop.mesh.alertMat.color.setHex(Math.floor(state.time * 10) % 2 === 0 ? 0xef4444 : 0x3b82f6);
            cop.mesh.coneMat.color.setHex(0xf87171);
            cop.mesh.coneMat.opacity = 0.36;
          } else if (cop.investigating || cop.alert > 0.1) {
            cop.mesh.alertMat.color.setHex(0xfbbf24);
            cop.mesh.coneMat.color.setHex(0xfbbf24);
            cop.mesh.coneMat.opacity = 0.3;
          } else {
            cop.mesh.coneMat.color.setHex(0xfde047);
            cop.mesh.coneMat.opacity = 0.24;
          }

          for (const pl of state.players) {
            if (pl.invuln <= 0 && !pl.hidden && dist2D(cop.x, cop.z, pl.x, pl.z) < cop.r + pl.r - 0.15) {
              state.hearts -= 1;
              pl.carriedLogs = [];
              syncPlayerBackLogs(pl);
              updateHUD();
              audio.playCaught();
              cop.chasing = false;
              cop.investigating = false;
              cop.alert = 0;
              state.cinemaTimer = 0;
              pl.autoTargetTree = null;
              if (state.hearts <= 0) {
                persistProgress();
                state.mode = 'gameover';
                showModal('gameover');
                return;
              } else {
                pl.x = -20; pl.z = 20; pl.invuln = 2.4;
                showToast('👮 पुलिस ने पकड़ लिया! सुरक्षित जगह से फिर शुरू करें', 2.2);
              }
            }
          }
        }

        let focusX = state.players[0].x;
        let focusZ = state.players[0].z;
        if (state.players.length > 1) {
          focusX = (state.players[0].x + state.players[1].x) * 0.5;
          focusZ = (state.players[0].z + state.players[1].z) * 0.5;
        }

        let desiredCamX, desiredCamY, desiredCamZ, lookX, lookY, lookZ;
        if (state.cinemaTimer > 0 && state.cinemaTree) {
          const cp = state.players[state.cinemaPlayerIdx] || state.players[0];
          const midX = (cp.x + state.cinemaTree.x) * 0.5;
          const midZ = (cp.z + state.cinemaTree.z) * 0.5;
          const orbit = state.time * 0.78;
          desiredCamX = midX + Math.sin(orbit) * 5.2;
          desiredCamY = 3.1;
          desiredCamZ = midZ + Math.cos(orbit) * 5.2;
          lookX = midX; lookY = 1.65; lookZ = midZ;
        } else {
          const horiz = Math.cos(state.camPitch) * state.camDist;
          desiredCamX = focusX + Math.sin(state.camYaw) * horiz;
          desiredCamY = Math.sin(state.camPitch) * state.camDist;
          desiredCamZ = focusZ + Math.cos(state.camYaw) * horiz;
          lookX = focusX; lookY = 1.0; lookZ = focusZ;
        }

        const shakeAmt = state.camShake > 0 ? (Math.random() - 0.5) * state.camShake * 0.45 : 0;
        camera.position.x += (desiredCamX - camera.position.x) * Math.min(1, dt * 6) + shakeAmt;
        camera.position.y += (desiredCamY - camera.position.y) * Math.min(1, dt * 6) + shakeAmt;
        camera.position.z += (desiredCamZ - camera.position.z) * Math.min(1, dt * 6);
        camera.lookAt(lookX, lookY, lookZ);

        drawMiniMap();
      }

      function resizeCanvas() {
        const rect = container.getBoundingClientRect();
        const w = Math.max(300, Math.floor(rect.width));
        const h = Math.max(300, Math.floor(rect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        renderer.render(scene, camera);
      }

      function loop(timestamp) {
        if (!lastTime) lastTime = timestamp;
        const dt = Math.min(0.05, (timestamp - lastTime) / 1000);
        lastTime = timestamp;
        update(dt);
        renderer.render(scene, camera);
        rafId = requestAnimationFrame(loop);
      }

      window.addEventListener('resize', resizeCanvas);

      window.onload = function () {
        initThree();
        resizeCanvas();
        enterLobby();
        if (rafId) cancelAnimationFrame(rafId);
        lastTime = 0;
        rafId = requestAnimationFrame(loop);
      };
    })();
