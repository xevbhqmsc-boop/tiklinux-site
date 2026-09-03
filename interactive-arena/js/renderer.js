// Interactive Arena - Canvas Renderer
class ArenaRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = canvas.width;
    this.height = canvas.height;
    this.frameData = null;
    this.screenShake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.starField = [];
    for (let i = 0; i < 80; i++) {
      this.starField.push({ x: Math.random() * 1920, y: Math.random() * 1080, size: Math.random() * 2 + 0.5, speed: Math.random() * 0.3 + 0.1, brightness: Math.random() });
    }
    this.themeColors = {
      neon: { primary: '#00f0ff', secondary: '#ff00e6', accent: '#39ff14', bg: 'rgba(0,0,0,0)' },
      fire: { primary: '#ff4500', secondary: '#ff8c00', accent: '#ffd700', bg: 'rgba(0,0,0,0)' },
      ice: { primary: '#00bfff', secondary: '#1e90ff', accent: '#e0f7fa', bg: 'rgba(0,0,0,0)' },
      toxic: { primary: '#39ff14', secondary: '#7fff00', accent: '#00ff7f', bg: 'rgba(0,0,0,0)' },
      galaxy: { primary: '#9b59b6', secondary: '#8e44ad', accent: '#3498db', bg: 'rgba(0,0,0,0)' },
    };
  }

  render(data) {
    this.frameData = data;
    if (!data) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    if (data.config && data.config.screenShake && data.totalDamage > 0) {
      const intensity = Math.min(8, data.totalDamage * 0.001);
      this.shakeX = (Math.random() - 0.5) * intensity;
      this.shakeY = (Math.random() - 0.5) * intensity;
      ctx.save();
      ctx.translate(this.shakeX, this.shakeY);
    }
    this.drawStarField(ctx, data.gameTime);
    this.drawArenaBorder(ctx, data);
    this.drawAvatars(ctx, data);
    this.drawBoss(ctx, data);
    this.drawEffects(ctx, data);
    this.drawDamageNumbers(ctx, data);
    this.drawWaveInfo(ctx, data);
    this.drawGoalBar(ctx, data);
    this.drawCombo(ctx, data);
    this.drawStats(ctx, data);
    if (data.config && data.config.screenShake) ctx.restore();
  }

  drawStarField(ctx, time) {
    for (const star of this.starField) {
      star.x -= star.speed;
      if (star.x < 0) { star.x = this.width; star.y = Math.random() * this.height; }
      const alpha = 0.3 + Math.sin(time * 2 + star.brightness * 10) * 0.2;
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawArenaBorder(ctx, data) {
    const colors = this.themeColors[data.config?.theme] || this.themeColors.neon;
    ctx.strokeStyle = colors.primary;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.3 + Math.sin(data.gameTime * 2) * 0.1;
    ctx.strokeRect(20, 20, this.width - 40, this.height - 40);
    ctx.globalAlpha = 1;
  }

  drawAvatars(ctx, data) {
    if (!data.avatars) return;
    for (const avatar of data.avatars) {
      if (avatar.opacity <= 0) continue;
      ctx.save();
      ctx.globalAlpha = avatar.opacity;
      const drawY = avatar.y + (avatar.jumpHeight || 0);
      ctx.fillStyle = avatar.color;
      ctx.shadowColor = avatar.color;
      ctx.shadowBlur = avatar.shielded ? 15 : 5;
      const s = avatar.size;
      ctx.fillRect(avatar.x - s / 2, drawY - s / 2, s, s);
      ctx.fillStyle = '#fff';
      ctx.fillRect(avatar.x - s / 4, drawY - s / 4, s / 2, s / 2);
      ctx.fillStyle = avatar.color;
      ctx.fillRect(avatar.x - s / 8, drawY - s / 8, s / 4, s / 4);
      ctx.shadowBlur = 0;
      if (avatar.shielded) {
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.5 + Math.sin(data.gameTime * 5) * 0.3;
        ctx.beginPath();
        ctx.arc(avatar.x, drawY, s / 2 + 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = avatar.opacity;
      }
      if (data.config?.showUsernames) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('@' + avatar.username, avatar.x, drawY - s / 2 - 6);
      }
      ctx.restore();
    }
  }

  drawBoss(ctx, data) {
    if (!data.boss || !data.bossActive) return;
    const boss = data.boss;
    ctx.save();
    if (boss.hitFlash > 0) {
      ctx.globalAlpha = 0.5 + Math.sin(data.gameTime * 30) * 0.5;
    }
    const colors = this.themeColors[data.config?.theme] || this.themeColors.neon;
    ctx.fillStyle = boss.rageMode ? '#ff0000' : colors.secondary;
    ctx.shadowColor = boss.rageMode ? '#ff0000' : colors.secondary;
    ctx.shadowBlur = 30;
    const s = boss.size;
    ctx.beginPath();
    ctx.moveTo(boss.x, boss.y - s);
    ctx.lineTo(boss.x + s * 0.8, boss.y - s * 0.3);
    ctx.lineTo(boss.x + s, boss.y + s * 0.5);
    ctx.lineTo(boss.x + s * 0.5, boss.y + s);
    ctx.lineTo(boss.x - s * 0.5, boss.y + s);
    ctx.lineTo(boss.x - s, boss.y + s * 0.5);
    ctx.lineTo(boss.x - s * 0.8, boss.y - s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = boss.rageMode ? '#ff4444' : '#fff';
    ctx.fillRect(boss.x - 12, boss.y - 15, 8, 8);
    ctx.fillRect(boss.x + 4, boss.y - 15, 8, 8);
    ctx.fillStyle = '#000';
    ctx.fillRect(boss.x - 10, boss.y - 13, 4, 4);
    ctx.fillRect(boss.x + 6, boss.y - 13, 4, 4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(boss.name, boss.x, boss.y - s - 20);
    const hpW = 120, hpH = 8;
    const hpX = boss.x - hpW / 2, hpY = boss.y - s - 12;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(hpX - 1, hpY - 1, hpW + 2, hpH + 2);
    ctx.fillStyle = '#333';
    ctx.fillRect(hpX, hpY, hpW, hpH);
    const hpPct = boss.hp / boss.maxHP;
    ctx.fillStyle = hpPct > 0.5 ? '#22c55e' : hpPct > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(hpX, hpY, hpW * hpPct, hpH);
    ctx.fillStyle = '#fff';
    ctx.font = '9px "Segoe UI", sans-serif';
    ctx.fillText(`LV.${boss.level}`, boss.x, boss.y - s - 26);
    if (boss.attacking) {
      ctx.strokeStyle = boss.rageMode ? '#ff0000' : colors.accent;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(boss.x, boss.y, boss.size + 20 + Math.sin(data.gameTime * 20) * 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawEffects(ctx, data) {
    if (!data.effects) return;
    for (const effect of data.effects) {
      const progress = effect.time / effect.duration;
      ctx.save();
      switch (effect.type) {
        case 'explosion':
          const radius = progress * 200 * (effect.scale || 1);
          const alpha = 1 - progress;
          ctx.globalAlpha = alpha;
          const grad = ctx.createRadialGradient(effect.x, effect.y, 0, effect.x, effect.y, radius);
          grad.addColorStop(0, 'rgba(255,200,50,1)');
          grad.addColorStop(0.4, 'rgba(255,100,0,0.8)');
          grad.addColorStop(1, 'rgba(255,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(effect.x, effect.y, radius, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'combo':
          ctx.globalAlpha = 1 - progress;
          ctx.fillStyle = '#FFD700';
          ctx.font = `bold ${40 + progress * 20}px "Segoe UI", sans-serif`;
          ctx.textAlign = 'center';
          ctx.shadowColor = '#FFD700';
          ctx.shadowBlur = 20;
          ctx.fillText(`${effect.count}x COMBO!`, effect.x, effect.y - progress * 30);
          ctx.shadowBlur = 0;
          break;
        case 'speech_bubble':
          ctx.globalAlpha = 1 - progress * 0.5;
          ctx.fillStyle = 'rgba(0,0,0,0.7)';
          const tw = ctx.measureText(effect.text).width + 16;
          ctx.beginPath();
          ctx.roundRect(effect.x - tw / 2, effect.y - 20 - progress * 10, tw, 24, 8);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '11px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(effect.text, effect.x, effect.y - 4 - progress * 10);
          break;
        case 'power_boost':
          ctx.globalAlpha = 1 - progress;
          ctx.fillStyle = '#39ff14';
          ctx.font = 'bold 14px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('POWER UP!', effect.x, effect.y - progress * 30);
          break;
        case 'xp_gain':
          ctx.globalAlpha = 1 - progress;
          ctx.fillStyle = '#FFD700';
          ctx.font = 'bold 11px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(effect.text, effect.x, effect.y - progress * 20);
          break;
        case 'boss_spawn':
          ctx.globalAlpha = 1 - progress;
          ctx.strokeStyle = '#ff0000';
          ctx.lineWidth = 3;
          const spawnR = progress * 300;
          ctx.beginPath();
          ctx.arc(effect.x, effect.y, spawnR, 0, Math.PI * 2);
          ctx.stroke();
          break;
        case 'boss_attack':
          ctx.globalAlpha = 1 - progress;
          ctx.fillStyle = 'rgba(255,0,0,0.3)';
          ctx.fillRect(0, effect.y, this.width, this.height - effect.y);
          break;
        case 'boss_defeat':
          ctx.globalAlpha = 1 - progress;
          for (let i = 0; i < 20; i++) {
            const angle = (i / 20) * Math.PI * 2;
            const dist = progress * 300;
            const px = effect.x + Math.cos(angle) * dist;
            const py = effect.y + Math.sin(angle) * dist;
            ctx.fillStyle = `hsl(${i * 18}, 100%, 50%)`;
            ctx.beginPath();
            ctx.arc(px, py, 5 * (1 - progress), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#FFD700';
          ctx.font = `bold ${30 + progress * 30}px "Segoe UI", sans-serif`;
          ctx.textAlign = 'center';
          ctx.shadowColor = '#FFD700';
          ctx.shadowBlur = 30;
          ctx.fillText('BOSS DEFEATED!', effect.x, effect.y - progress * 50);
          ctx.shadowBlur = 0;
          break;
        case 'batch_like':
          ctx.globalAlpha = 1 - progress;
          ctx.fillStyle = '#FF6B6B';
          ctx.font = `bold ${16 + Math.min(effect.count, 100) * 0.2}px "Segoe UI", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(`+${effect.count} LIKES`, effect.x, effect.y - progress * 40);
          break;
        case 'meteor':
          const my = effect.y + progress * (effect.targetY - effect.y);
          ctx.globalAlpha = 1 - progress * 0.3;
          ctx.fillStyle = '#ff4500';
          ctx.shadowColor = '#ff4500';
          ctx.shadowBlur = 20;
          ctx.beginPath();
          ctx.arc(effect.x, my, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,100,0,0.5)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(effect.x, my);
          ctx.lineTo(effect.x + (Math.random() - 0.5) * 30, my - 80);
          ctx.stroke();
          ctx.shadowBlur = 0;
          break;
        case 'shield':
          ctx.globalAlpha = (1 - progress) * 0.5;
          ctx.strokeStyle = '#FFD700';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(effect.x, effect.y, 30 + progress * 10, 0, Math.PI * 2);
          ctx.stroke();
          break;
        case 'rage_mode':
          ctx.globalAlpha = 1 - progress;
          ctx.fillStyle = '#ff0000';
          ctx.font = `bold ${20 + progress * 10}px "Segoe UI", sans-serif`;
          ctx.textAlign = 'center';
          ctx.shadowColor = '#ff0000';
          ctx.shadowBlur = 20;
          ctx.fillText('RAGE MODE!', effect.x, effect.y - 60 - progress * 30);
          ctx.shadowBlur = 0;
          break;
      }
      ctx.restore();
    }
  }

  drawDamageNumbers(ctx, data) {
    if (!data.damageNumbers) return;
    for (const d of data.damageNumbers) {
      ctx.save();
      ctx.globalAlpha = d.opacity;
      ctx.fillStyle = '#FFD700';
      ctx.font = 'bold 16px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 4;
      ctx.fillText('-' + d.text, d.x, d.y);
      ctx.shadowBlur = 0;
      ctx.restore();
    }
  }

  drawWaveInfo(ctx, data) {
    if (!data.currentWave || data.currentWave === 0) return;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.roundRect(this.width / 2 - 80, 10, 160, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`WAVE ${data.currentWave}`, this.width / 2, 28);
    ctx.restore();
  }

  drawGoalBar(ctx, data) {
    if (!data.goalTarget || data.goalTarget <= 0) return;
    const pct = data.goalProgress / data.goalTarget;
    const barW = 300, barH = 12;
    const barX = this.width / 2 - barW / 2, barY = this.height - 40;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.beginPath();
    ctx.roundRect(barX - 4, barY - 4, barW + 8, barH + 8, 6);
    ctx.fill();
    ctx.fillStyle = '#222';
    ctx.fillRect(barX, barY, barW, barH);
    const colors = this.themeColors[data.config?.theme] || this.themeColors.neon;
    const grad = ctx.createLinearGradient(barX, 0, barX + barW * pct, 0);
    grad.addColorStop(0, colors.primary);
    grad.addColorStop(1, colors.accent);
    ctx.fillStyle = grad;
    ctx.fillRect(barX, barY, barW * pct, barH);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${data.goalProgress.toLocaleString()} / ${data.goalTarget.toLocaleString()}`, this.width / 2, barY + barH - 1);
    ctx.fillStyle = '#aaa';
    ctx.font = '9px "Segoe UI", sans-serif';
    ctx.fillText(data.bossActive ? 'BOSS HP' : 'GOAL', this.width / 2, barY - 6);
    ctx.restore();
  }

  drawCombo(ctx, data) {
    if (!data.combo || data.combo <= 0) return;
    ctx.save();
    ctx.fillStyle = '#FFD700';
    ctx.font = 'bold 24px "Segoe UI", sans-serif';
    ctx.textAlign = 'right';
    ctx.shadowColor = '#FFD700';
    ctx.shadowBlur = 15;
    ctx.fillText(`${data.combo}x COMBO`, this.width - 30, 60);
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  drawStats(ctx, data) {
    if (!data.running) return;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.roundRect(10, 10, 140, 60, 8);
    ctx.fill();
    ctx.fillStyle = '#aaa';
    ctx.font = '10px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`❤ ${data.totalLikes.toLocaleString()}`, 20, 28);
    ctx.fillText(`🎁 ${data.totalGifts.toLocaleString()}`, 20, 42);
    ctx.fillText(`💬 ${data.totalComments.toLocaleString()}`, 20, 56);
    ctx.restore();
  }
}
