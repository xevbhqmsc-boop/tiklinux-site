// Interactive Arena - Core Game Engine
const EventEmitter = require('events');

class ArenaEngine extends EventEmitter {
  constructor(config = {}) {
    super();
    this.config = Object.assign({
      enabled: true,
      width: 1920,
      height: 1080,
      maxAvatars: 50,
      avatarSpeed: 2,
      effectsLevel: 2,
      soundsEnabled: true,
      theme: 'neon',
      bossEnabled: true,
      waveEnabled: true,
      goalTarget: 50000,
      damagePerLike: 1,
      damagePerGift: 10,
      waveSize: 10,
      difficulty: 1,
      animationStyle: 'pixel',
      backgroundOpacity: 0,
      showUsernames: true,
      showComments: true,
      xpEnabled: true,
      screenShake: true,
      particles: true,
      damageNumbers: true,
      cinematicEffects: true,
      comboThreshold: 5,
    }, config);

    this.state = {
      running: false,
      paused: false,
      totalLikes: 0,
      totalGifts: 0,
      totalComments: 0,
      totalDamage: 0,
      currentWave: 0,
      bossActive: false,
      bossHP: 0,
      bossMaxHP: 0,
      goalProgress: 0,
      combo: 0,
      comboTimer: 0,
      lastEventTime: 0,
      mvpViewer: null,
      topContributors: {},
      waveEnemies: 0,
      waveDefeated: 0,
      gameTime: 0,
    };

    this.avatars = new Map();
    this.boss = null;
    this.effects = [];
    this.eventQueue = [];
    this.particles = [];
    this.damageNumbers = [];
    this.waveEnemies = [];
    this.lastBatchTime = 0;
    this.batchEvents = [];
    this.animationFrame = null;
    this.lastFrameTime = 0;
  }

  start() {
    if (this.state.running) return;
    this.state.running = true;
    this.state.paused = false;
    this.state.currentWave = 0;
    this.state.totalLikes = 0;
    this.state.totalGifts = 0;
    this.state.totalComments = 0;
    this.state.totalDamage = 0;
    this.state.goalProgress = 0;
    this.state.combo = 0;
    this.state.gameTime = 0;
    this.avatars.clear();
    this.effects = [];
    this.particles = [];
    this.damageNumbers = [];
    this.waveEnemies = [];
    this.state.mvpViewer = null;
    this.state.topContributors = {};
    this.emit('start');
    if (this.config.waveEnabled) this.nextWave();
    this.gameLoop(performance.now());
  }

  stop() {
    this.state.running = false;
    if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
    this.avatars.clear();
    this.boss = null;
    this.effects = [];
    this.particles = [];
    this.waveEnemies = [];
    this.emit('stop');
  }

  pause() { this.state.paused = true; this.emit('pause'); }
  resume() { this.state.paused = false; this.emit('resume'); }

  gameLoop(timestamp) {
    if (!this.state.running) return;
    const dt = Math.min((timestamp - this.lastFrameTime) / 1000, 0.05);
    this.lastFrameTime = timestamp;
    if (!this.state.paused) {
      this.state.gameTime += dt;
      this.processBatchEvents();
      this.updateAvatars(dt);
      this.updateBoss(dt);
      this.updateEffects(dt);
      this.updateParticles(dt);
      this.updateDamageNumbers(dt);
      this.checkWaveProgress();
      this.updateCombo(dt);
    }
    this.emit('frame', this.getFrameData());
    this.animationFrame = requestAnimationFrame((t) => this.gameLoop(t));
  }

  processBatchEvents() {
    const now = performance.now();
    if (now - this.lastBatchTime < 100) return;
    if (this.batchEvents.length === 0) return;
    const events = this.batchEvents.splice(0);
    const likes = events.filter(e => e.type === 'like');
    const gifts = events.filter(e => e.type === 'gift');
    const comments = events.filter(e => e.type === 'comment');
    if (likes.length > 0) {
      const totalDmg = likes.length * this.config.damagePerLike;
      this.dealDamage(totalDmg, 'likes');
      if (likes.length >= this.config.comboThreshold) {
        this.triggerCombo(likes.length);
      }
      const batchEffect = { type: 'batch_like', count: likes.length, x: Math.random() * this.config.width, y: Math.random() * this.config.height * 0.5, time: 0, duration: 1.5 };
      this.effects.push(batchEffect);
    }
    gifts.forEach(g => this.processGift(g));
    comments.forEach(c => this.processComment(c));
    this.lastBatchTime = now;
  }

  dealDamage(amount, source) {
    this.state.totalDamage += amount;
    if (this.boss && this.state.bossActive) {
      this.boss.hp = Math.max(0, this.boss.hp - amount);
      this.addDamageNumber(amount, this.boss.x, this.boss.y - 40);
      this.emit('bossDamage', { hp: this.boss.hp, maxHP: this.boss.maxHP, damage: amount });
      if (this.boss.hp <= 0) this.bossDefeated();
    }
    this.state.goalProgress = Math.min(this.config.goalTarget, this.state.goalProgress + amount);
    this.emit('goalUpdate', { progress: this.state.goalProgress, target: this.config.goalTarget });
    if (this.state.goalProgress >= this.config.goalTarget && this.state.bossActive) {
      this.bossDefeated();
    }
  }

  processGift(event) {
    const value = event.giftValue || 1;
    const totalDmg = value * this.config.damagePerGift;
    this.state.totalGifts += value;
    if (value >= 1000) {
      this.bigGiftEvent(event);
    } else {
      this.smallGiftEffect(event, totalDmg);
    }
  }

  smallGiftEffect(event, damage) {
    this.dealDamage(damage, 'gift');
    const avatar = this.findAvatar(event.username);
    if (avatar) {
      avatar.power = Math.min(100, avatar.power + 20);
      avatar.speed = Math.min(8, avatar.speed + 1);
      avatar.shielded = true;
      avatar.shieldTime = 3;
      this.addEffect({ type: 'power_boost', x: avatar.x, y: avatar.y, time: 0, duration: 1 });
      this.addEffect({ type: 'shield', x: avatar.x, y: avatar.y, time: 0, duration: 3 });
    }
  }

  bigGiftEvent(event) {
    const value = event.giftValue || 1000;
    this.dealDamage(value * this.config.damagePerGift, 'big_gift');
    if (value >= 5000) {
      this.spawnBoss('MEGA_BOSS', value);
    } else if (value >= 2000) {
      this.addEffect({ type: 'explosion', x: this.config.width / 2, y: this.config.height / 2, time: 0, duration: 2, scale: 2 });
      this.state.screenShake = 10;
    } else {
      this.addEffect({ type: 'meteor', x: Math.random() * this.config.width, y: -50, time: 0, duration: 1.5, targetY: this.config.height * 0.6 });
    }
    this.emit('bigGift', { username: event.username, giftName: event.giftName, value });
  }

  processComment(event) {
    this.state.totalComments++;
    const avatar = this.findAvatar(event.username);
    if (avatar) {
      avatar.jumping = true;
      avatar.jumpTime = 0.5;
      if (this.config.showComments && event.comment) {
        this.addEffect({ type: 'speech_bubble', x: avatar.x, y: avatar.y - 30, text: event.comment.substring(0, 30), time: 0, duration: 2 });
      }
      this.addEffect({ type: 'xp_gain', x: avatar.x, y: avatar.y - 20, text: '+10 XP', time: 0, duration: 1 });
      avatar.xp += 10;
    }
  }

  addViewer(username, avatarUrl) {
    if (this.avatars.has(username)) return this.avatars.get(username);
    if (this.avatars.size >= this.config.maxAvatars) {
      const oldest = this.avatars.keys().next().value;
      this.avatars.delete(oldest);
    }
    const colors = ['#FF6B6B','#4ECDC4','#45B7D1','#96CEB4','#FFEAA7','#DDA0DD','#98D8C8','#F7DC6F','#BB8FCE','#85C1E9','#F8C471','#82E0AA'];
    const color = colors[this.avatars.size % colors.length];
    const avatar = {
      username, avatarUrl, color,
      x: -50, y: this.config.height * 0.3 + Math.random() * this.config.height * 0.5,
      targetX: 100 + Math.random() * (this.config.width - 200),
      targetY: this.config.height * 0.3 + Math.random() * this.config.height * 0.5,
      speed: this.config.avatarSpeed + Math.random(),
      size: 24 + Math.random() * 8,
      direction: 1,
      jumping: false,
      jumpTime: 0,
      jumpHeight: 0,
      power: 0,
      shielded: false,
      shieldTime: 0,
      xp: 0,
      level: 1,
      attacking: false,
      attackTime: 0,
      opacity: 0,
      fadeIn: true,
      entering: true,
      score: 0,
    };
    this.avatars.set(username, avatar);
    if (!this.state.topContributors[username]) this.state.topContributors[username] = 0;
    this.emit('avatarJoin', { username, color, total: this.avatars.size });
    return avatar;
  }

  findAvatar(username) {
    return this.avatars.get(username) || null;
  }

  updateAvatars(dt) {
    for (const [name, avatar] of this.avatars) {
      if (avatar.fadeIn) {
        avatar.opacity = Math.min(1, avatar.opacity + dt * 3);
        if (avatar.opacity >= 1) avatar.fadeIn = false;
      }
      if (avatar.entering) {
        avatar.x += (avatar.targetX - avatar.x) * dt * 2;
        avatar.y += (avatar.targetY - avatar.y) * dt * 2;
        if (Math.abs(avatar.x - avatar.targetX) < 5 && Math.abs(avatar.y - avatar.targetY) < 5) {
          avatar.entering = false;
        }
      } else {
        if (Math.random() < 0.005) {
          avatar.targetX = 80 + Math.random() * (this.config.width - 160);
          avatar.targetY = this.config.height * 0.3 + Math.random() * this.config.height * 0.5;
        }
        const dx = avatar.targetX - avatar.x;
        const dy = avatar.targetY - avatar.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 3) {
          avatar.x += (dx / dist) * avatar.speed * 60 * dt;
          avatar.y += (dy / dist) * avatar.speed * 60 * dt;
          avatar.direction = dx > 0 ? 1 : -1;
        }
      }
      if (avatar.jumping) {
        avatar.jumpTime -= dt;
        avatar.jumpHeight = Math.sin((0.5 - avatar.jumpTime) * Math.PI * 4) * 30;
        if (avatar.jumpTime <= 0) { avatar.jumping = false; avatar.jumpHeight = 0; }
      }
      if (avatar.shielded) {
        avatar.shieldTime -= dt;
        if (avatar.shieldTime <= 0) avatar.shielded = false;
      }
      avatar.x = Math.max(20, Math.min(this.config.width - 20, avatar.x));
      avatar.y = Math.max(this.config.height * 0.25, Math.min(this.config.height - 60, avatar.y));
    }
  }

  spawnBoss(type, power) {
    this.boss = {
      type: type || 'DARK_TITAN',
      name: type === 'MEGA_BOSS' ? 'MEGA TITAN' : 'DARK TITAN',
      hp: 1000 + power * 10,
      maxHP: 1000 + power * 10,
      x: this.config.width / 2,
      y: this.config.height * 0.35,
      size: 80,
      phase: 0,
      attacking: false,
      attackTime: 0,
      hitFlash: 0,
      rageMode: false,
      defeated: false,
      defeatTime: 0,
      level: this.state.currentWave + 1,
    };
    this.state.bossActive = true;
    this.state.bossHP = this.boss.hp;
    this.state.bossMaxHP = this.boss.maxHP;
    this.addEffect({ type: 'boss_spawn', x: this.boss.x, y: this.boss.y, time: 0, duration: 2 });
    this.emit('bossSpawn', { name: this.boss.name, hp: this.boss.hp, level: this.boss.level });
  }

  updateBoss(dt) {
    if (!this.boss || !this.state.bossActive) return;
    if (this.boss.hitFlash > 0) this.boss.hitFlash -= dt;
    this.boss.phase += dt;
    if (this.boss.hp < this.boss.maxHP * 0.3 && !this.boss.rageMode) {
      this.boss.rageMode = true;
      this.boss.size = 100;
      this.addEffect({ type: 'rage_mode', x: this.boss.x, y: this.boss.y, time: 0, duration: 1.5 });
      this.emit('bossRage', { name: this.boss.name });
    }
    this.boss.x = this.config.width / 2 + Math.sin(this.boss.phase * 0.5) * 100;
    if (this.boss.attacking) {
      this.boss.attackTime -= dt;
      if (this.boss.attackTime <= 0) this.boss.attacking = false;
    } else if (Math.random() < 0.01) {
      this.boss.attacking = true;
      this.boss.attackTime = 0.5;
      this.addEffect({ type: 'boss_attack', x: this.boss.x, y: this.boss.y + 40, time: 0, duration: 0.8 });
    }
    this.state.bossHP = this.boss.hp;
  }

  bossDefeated() {
    if (!this.boss || this.boss.defeated) return;
    this.boss.defeated = true;
    this.boss.defeatTime = 3;
    this.addEffect({ type: 'boss_defeat', x: this.boss.x, y: this.boss.y, time: 0, duration: 3 });
    this.state.screenShake = 15;
    const mvp = this.getMVP();
    const stats = {
      totalLikes: this.state.totalLikes,
      totalGifts: this.state.totalGifts,
      totalComments: this.state.totalComments,
      totalDamage: this.state.totalDamage,
      mvp: mvp,
      topContributors: Object.entries(this.state.topContributors).sort((a, b) => b[1] - a[1]).slice(0, 5),
    };
    this.emit('bossDefeated', stats);
    setTimeout(() => {
      this.boss = null;
      this.state.bossActive = false;
      if (this.config.waveEnabled) {
        setTimeout(() => this.nextWave(), 3000);
      }
    }, 3000);
  }

  nextWave() {
    this.state.currentWave++;
    this.state.waveEnemies = this.config.waveSize * this.state.currentWave;
    this.state.waveDefeated = 0;
    this.emit('waveStart', { wave: this.state.currentWave, enemies: this.state.waveEnemies });
    if (this.state.currentWave % 3 === 0) {
      this.spawnBoss(null, this.state.currentWave * 500);
    }
  }

  checkWaveProgress() {
    if (!this.config.waveEnabled || this.state.bossActive) return;
    if (this.state.waveDefeated >= this.state.waveEnemies && this.state.waveEnemies > 0) {
      this.emit('waveComplete', { wave: this.state.currentWave });
      setTimeout(() => this.nextWave(), 2000);
    }
  }

  triggerCombo(count) {
    this.state.combo = count;
    this.state.comboTimer = 3;
    const bonusDmg = count * 5;
    this.dealDamage(bonusDmg, 'combo');
    this.addEffect({ type: 'combo', count, x: this.config.width / 2, y: this.config.height * 0.2, time: 0, duration: 2 });
    this.emit('combo', { count, damage: bonusDmg });
  }

  updateCombo(dt) {
    if (this.state.comboTimer > 0) {
      this.state.comboTimer -= dt;
      if (this.state.comboTimer <= 0) this.state.combo = 0;
    }
  }

  addEffect(effect) { this.effects.push(effect); }

  addDamageNumber(amount, x, y) {
    this.damageNumbers.push({
      text: amount >= 1000 ? (amount / 1000).toFixed(1) + 'K' : String(amount),
      x, y, time: 0, duration: 1.5, vy: -60, opacity: 1,
    });
  }

  updateEffects(dt) {
    this.effects = this.effects.filter(e => { e.time += dt; return e.time < e.duration; });
  }

  updateParticles(dt) {
    this.particles = this.particles.filter(p => {
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      p.opacity = Math.max(0, p.life / p.maxLife);
      return p.life > 0;
    });
  }

  updateDamageNumbers(dt) {
    this.damageNumbers = this.damageNumbers.filter(d => {
      d.time += dt; d.y += d.vy * dt; d.vy *= 0.95;
      d.opacity = Math.max(0, 1 - d.time / d.duration);
      return d.time < d.duration;
    });
  }

  getMVP() {
    let mvp = null, maxScore = 0;
    for (const [name, score] of Object.entries(this.state.topContributors)) {
      if (score > maxScore) { maxScore = score; mvp = name; }
    }
    return mvp;
  }

  handleEvent(event) {
    if (!this.state.running) return;
    if (event.type === 'like') {
      this.state.totalLikes++;
      const avatar = this.addViewer(event.username, event.avatarUrl);
      if (avatar) { avatar.score += 1; this.state.topContributors[event.username] = (this.state.topContributors[event.username] || 0) + 1; }
      this.batchEvents.push(event);
    } else if (event.type === 'gift') {
      this.batchEvents.push(event);
      const avatar = this.addViewer(event.username, event.avatarUrl);
      if (avatar) { this.state.topContributors[event.username] = (this.state.topContributors[event.username] || 0) + (event.giftValue || 1); }
    } else if (event.type === 'comment') {
      this.batchEvents.push(event);
      this.addViewer(event.username, event.avatarUrl);
    } else if (event.type === 'join') {
      this.addViewer(event.username, event.avatarUrl);
    }
    this.emit('event', event);
  }

  getFrameData() {
    const avatarsArr = [];
    for (const [, a] of this.avatars) avatarsArr.push({ ...a });
    return {
      running: this.state.running,
      gameTime: this.state.gameTime,
      totalLikes: this.state.totalLikes,
      totalGifts: this.state.totalGifts,
      totalComments: this.state.totalComments,
      totalDamage: this.state.totalDamage,
      currentWave: this.state.currentWave,
      bossActive: this.state.bossActive,
      boss: this.boss ? { ...this.boss } : null,
      goalProgress: this.state.goalProgress,
      goalTarget: this.config.goalTarget,
      combo: this.state.combo,
      avatars: avatarsArr,
      effects: this.effects.filter(e => true),
      particles: this.particles.filter(p => true),
      damageNumbers: this.damageNumbers.filter(d => true),
      config: this.config,
    };
  }

  updateConfig(newConfig) {
    Object.assign(this.config, newConfig);
    this.emit('configUpdate', this.config);
  }
}

module.exports = ArenaEngine;
