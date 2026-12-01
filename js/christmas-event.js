/**
 * Charles' Bible - 크리스마스 특별 이벤트: 「나만의 크리스마스 트리 키우기」 컨트롤러
 * [1~5단계 말씀 통독 성장, 친구 응원 오너먼트 해금, 8슬롯 자유 배치, 찰스 등 뒤 실시간 장착, 청년부 크리스마스 숲]
 */

const STAGE_META = [
  { stage: 1, req: 0,  icon: '🌱', title: '1단계 · 아기 전나무 새싹',   unlockDesc: '즉시 찰스 장착 가능 · 기본 원목 화분' },
  { stage: 2, req: 5,  icon: '🌿', title: '2단계 · 무럭무럭 아기 트리', unlockDesc: '오너먼트 슬롯 2개 개방' },
  { stage: 3, req: 12, icon: '🌲', title: '3단계 · 튼튼한 전나무 트리', unlockDesc: '오너먼트 슬롯 4개 + 전구 가랜드 개방' },
  { stage: 4, req: 22, icon: '🎄', title: '4단계 · 풍성한 성탄 트리',   unlockDesc: '오너먼트 슬롯 6개 + 화분/선물 받침대 개방' },
  { stage: 5, req: 35, icon: '✨', title: '5단계 · 영광의 별빛 대형 트리', unlockDesc: '오너먼트 8슬롯 풀개방 + 꼭대기 장식 + 별빛 후광' }
];

const ChristmasEventApp = {
  currentUser: null,
  treeConfig: null,
  eventStats: null,
  activeTab: 'grow',
  viewMode: 'with_charles', // 'with_charles' | 'tree_only'
  selectedSlot: 0,
  isAdminMode: false,
  simBonus: { extraChapters: 0, extraPoints: 0 },
  pendingUnlock: null, // { category, partId, part }
  toastTimer: null,
  lastCheerTimes: {},

  async init() {
    console.log('🎄 [ChristmasEventApp] Initializing Christmas Tree Event Studio...');
    this.spawnSnowflakes();

    const urlParams = new URLSearchParams(window.location.search);
    this.isAdminMode = urlParams.get('admin') === 'true' || urlParams.get('admin') === '1';

    await this.loadCurrentUser();
    if (this.isAdminMode) {
      await this.setupAdminToolbar();
    }

    // 최신 클라우드 상태 동기화
    if (typeof StorageService !== 'undefined' && StorageService.syncFromCloud && this.currentUser) {
      try {
        await StorageService.syncFromCloud(this.currentUser.id);
      } catch (e) {
        console.warn('🎄 Cloud sync skipped:', e);
      }
    }

    this.refreshState();
    this.renderAll();
    this.loadForestGallery();
  },

  spawnSnowflakes() {
    const container = document.getElementById('xmas-snow-layer');
    if (!container) return;
    const count = 28;
    let html = '';
    for (let i = 0; i < count; i++) {
      const left = (Math.random() * 100).toFixed(2);
      const size = (2 + Math.random() * 4).toFixed(1);
      const duration = (7 + Math.random() * 10).toFixed(2);
      const delay = (-Math.random() * 15).toFixed(2);
      html += `<span class="xmas-snowflake" style="left:${left}%;width:${size}px;height:${size}px;animation-duration:${duration}s;animation-delay:${delay}s;"></span>`;
    }
    container.innerHTML = html;
  },

  async loadCurrentUser() {
    if (typeof AuthService !== 'undefined' && AuthService.getCurrentUser) {
      this.currentUser = AuthService.getCurrentUser();
    }
    if (!this.currentUser) {
      const users = (typeof AuthService !== 'undefined' && AuthService.getAllUsersLocal)
        ? AuthService.getAllUsersLocal()
        : [];
      if (users && users.length > 0) {
        this.currentUser = users[0];
      } else {
        this.currentUser = { id: 'admin_test', name: '서원경 청년', nickname: '성도' };
      }
    }

    const chip = document.getElementById('xmas-session-chip');
    if (chip) {
      const name = this.currentUser.nickname || this.currentUser.name || '성도';
      chip.innerHTML = `<span>🎄</span> <span><strong>${this.escapeHtml(name)}님</strong>의 트리</span>`;
    }
  },

  async setupAdminToolbar() {
    const bar = document.getElementById('admin-test-bar');
    if (bar) bar.style.display = 'flex';

    const select = document.getElementById('admin-user-select');
    if (!select) return;

    let users = [];
    if (typeof AuthService !== 'undefined') {
      try {
        users = AuthService.getAllUsers ? await AuthService.getAllUsers() : AuthService.getAllUsersLocal();
      } catch (e) {
        users = AuthService.getAllUsersLocal ? AuthService.getAllUsersLocal() : [];
      }
    }
    if (!users || users.length === 0) users = [this.currentUser];

    select.innerHTML = users.map(u => {
      const isSelected = String(u.id) === String(this.currentUser.id) ? 'selected' : '';
      const display = u.nickname || u.name || u.id;
      return `<option value="${this.escapeHtml(u.id)}" ${isSelected}>${this.escapeHtml(display)} (${this.escapeHtml(u.id)})</option>`;
    }).join('');

    select.addEventListener('change', async (e) => {
      const targetId = e.target.value;
      const targetUser = users.find(u => String(u.id) === String(targetId)) || { id: targetId, name: targetId, nickname: targetId };
      this.currentUser = targetUser;
      this.simBonus = { extraChapters: 0, extraPoints: 0 };

      if (typeof AUTH_CONFIG !== 'undefined' && AUTH_CONFIG.STORAGE_KEY_USER) {
        localStorage.setItem(AUTH_CONFIG.STORAGE_KEY_USER, JSON.stringify(targetUser));
      }

      if (typeof StorageService !== 'undefined' && StorageService.syncFromCloud) {
        try { await StorageService.syncFromCloud(targetUser.id); } catch (err) { }
      }

      await this.loadCurrentUser();
      this.refreshState();
      this.renderAll();
      this.showToast(`👤 [테스트 계정 전환] ${targetUser.nickname || targetUser.name}님으로 전환했어요.`);
    });
  },

  refreshState() {
    this.treeConfig = TalentService.getChristmasTreeConfig();
    this.eventStats = TalentService.getChristmasEventStats(null, this.treeConfig, this.simBonus);

    // 현재 선택된 슬롯이 아직 잠겨있다면 0번으로 보정
    const unlockedCount = CHRISTMAS_EVENT_CONFIG.slotCountsByStage[this.treeConfig.stage - 1] || 0;
    if (unlockedCount > 0 && this.selectedSlot >= unlockedCount) {
      this.selectedSlot = 0;
    }

    this.updateAdminSimLabel();
  },

  updateAdminSimLabel() {
    const el = document.getElementById('admin-sim-status');
    if (!el || !this.eventStats) return;
    if (this.simBonus.extraChapters > 0 || this.simBonus.extraPoints > 0) {
      el.textContent = `🧪 시뮬레이션 적용 중: 실제 12월 통독 ${this.eventStats.realEventChapters}장 + 가상 ${this.simBonus.extraChapters}장 / 가상 장식포인트 +${this.simBonus.extraPoints}P (실제 통독 DB 미변경)`;
    } else {
      el.textContent = `실제 데이터 기준 (12/01~12/31 통독 ${this.eventStats.realEventChapters}장 · 오늘 날짜 ${this.eventStats.todayStr})`;
    }
  },

  // ==================== 핵심 액션 ====================
  plantMyTree() {
    const cfg = TalentService.getChristmasTreeConfig();
    cfg.planted = true;
    cfg.stage = Math.max(1, this.eventStats ? this.eventStats.maxUnlockedStage : 1);
    TalentService.saveChristmasTreeConfig(cfg, true);
    TalentService.grantChristmasTreeItem(true);

    this.refreshState();
    this.renderAll();
    this.spawnCelebrationBurst();
    this.showToast('🌱 나만의 크리스마스 나무를 심고 찰스 등 뒤에 장착했어요! ✨');
    this.loadForestGallery();
  },

  growTreeToUnlockedStage() {
    if (!this.treeConfig || !this.eventStats) return;
    if (this.eventStats.maxUnlockedStage <= this.treeConfig.stage) return;

    this.treeConfig.stage = this.eventStats.maxUnlockedStage;
    if (this.treeConfig.stage >= 3 && !this.treeConfig.garland) {
      this.treeConfig.garland = 'warm';
    }
    TalentService.saveChristmasTreeConfig(this.treeConfig, true);
    this.refreshState();
    this.renderAll();
    this.spawnCelebrationBurst();
    this.showToast(`🎉 축하해요! 트리가 ${this.treeConfig.stage}단계로 무럭무럭 자랐어요! 🎄✨`);
    this.loadForestGallery();
  },

  toggleEquipTree() {
    if (!this.treeConfig || !this.treeConfig.planted) return;
    const equipped = TalentService.getEquipped();
    const isEquipped = equipped.back === 'back_my_christmas_tree';

    if (isEquipped) {
      TalentService.unequipItem('back_my_christmas_tree');
      this.showToast('찰스 등 뒤에서 크리스마스 트리를 잠시 내려놓았어요.');
    } else {
      TalentService.grantChristmasTreeItem(true);
      this.showToast('🎄 나만의 크리스마스 트리를 찰스 등 뒤에 장착했어요! 홈과 양떼목장에서도 보여요 ✨');
    }
    this.renderStage();
  },

  setViewMode(mode) {
    this.viewMode = mode;
    document.getElementById('btn-view-charles')?.classList.toggle('active', mode === 'with_charles');
    document.getElementById('btn-view-tree')?.classList.toggle('active', mode === 'tree_only');
    this.renderStage();
  },

  switchTab(tabId) {
    this.activeTab = tabId;
    document.querySelectorAll('.studio-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    document.querySelectorAll('.studio-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === `panel-${tabId}`);
    });
    this.renderSlotOverlay();
  },

  selectSlot(slotIdx) {
    const slotMeta = CHRISTMAS_TREE_SLOTS[slotIdx];
    if (!slotMeta) return;
    if (this.treeConfig.stage < slotMeta.minStage) {
      this.showToast(`🔒 ${slotMeta.minStage}단계로 성장하면 ${slotIdx + 1}번 가지 슬롯이 열려요!`);
      return;
    }
    this.selectedSlot = slotIdx;
    this.renderOrnamentPanel();
    this.renderSlotOverlay();
  },

  // 🔓 포인트 소진 해금 모달 오픈 & 확정 처리
  openUnlockModal(category, partId, part) {
    const cost = part.reqPoints || 0;
    const avail = this.eventStats.availablePoints;
    if (avail < cost) {
      this.showToast(`🔒 장식 포인트가 부족해요! (필요 ${cost}P / 현재 보유 ${avail}P)`);
      return;
    }

    this.pendingUnlock = { category, partId, part };

    const modal = document.getElementById('xmas-unlock-modal');
    const previewEl = document.getElementById('unlock-modal-preview');
    const badgeEl = document.getElementById('unlock-modal-cost-badge');
    const titleEl = document.getElementById('unlock-modal-title');
    const descEl = document.getElementById('unlock-modal-desc');
    const balEl = document.getElementById('unlock-modal-balance');
    const btnEl = document.getElementById('btn-unlock-modal-confirm');

    if (previewEl) {
      if ((category === 'ornament' || category === 'topper') && typeof getChristmasPartIconSvg === 'function') {
        previewEl.innerHTML = getChristmasPartIconSvg(category, partId);
      } else {
        previewEl.textContent = part.icon || '🎁';
      }
    }
    if (badgeEl) badgeEl.textContent = `-${cost}P 소진`;
    if (titleEl) titleEl.textContent = `${part.name} 해금`;
    if (descEl) descEl.textContent = part.desc || '포인트를 사용해 이 장식을 영구 해금합니다.';
    if (balEl) {
      balEl.innerHTML = `
        <span>현재 보유 <strong>${avail}P</strong></span>
        <span class="balance-arrow">➔</span>
        <span>해금 후 <strong class="after-val">${avail - cost}P</strong></span>
      `;
    }
    if (btnEl) btnEl.textContent = `🔓 ${cost}P로 해금 & 장착`;
    if (modal) modal.style.display = 'flex';
  },

  closeUnlockModal() {
    this.pendingUnlock = null;
    const modal = document.getElementById('xmas-unlock-modal');
    if (modal) modal.style.display = 'none';
  },

  confirmUnlockPart() {
    if (!this.pendingUnlock) return;
    const { category, partId, part } = this.pendingUnlock;
    const res = TalentService.unlockChristmasPart(category, partId, this.simBonus);
    this.closeUnlockModal();

    if (!res || !res.success) {
      this.showToast((res && res.error) || '포인트가 부족해 해금할 수 없어요.');
      return;
    }

    // 해금 완료 즉시 해당 파츠를 트리에 자동 장착!
    const cfg = TalentService.getChristmasTreeConfig();
    if (category === 'ornament') {
      cfg.slots[this.selectedSlot] = partId;
    } else if (category === 'garland') {
      cfg.garland = partId;
    } else if (category === 'topper') {
      cfg.topper = partId;
    } else if (category === 'pot') {
      cfg.pot = partId;
    }
    TalentService.saveChristmasTreeConfig(cfg, true);

    this.refreshState();
    this.renderAll();
    this.spawnCelebrationBurst();
    this.showToast(`🎉 [${part.name}] 해금 및 장착 완료! (-${res.spent}P · 남은 포인트 ${this.eventStats.availablePoints}P)`);
  },

  selectOrnament(ornId) {
    const part = CHRISTMAS_TREE_PARTS.ornaments[ornId];
    if (!part) return;
    const unlockedCount = CHRISTMAS_EVENT_CONFIG.slotCountsByStage[this.treeConfig.stage - 1] || 0;
    if (unlockedCount === 0) {
      this.showToast('🌱 2단계(12월 통독 5장)부터 오너먼트를 매달 수 있어요!');
      return;
    }

    const isUnlocked = TalentService.isChristmasPartUnlocked(this.treeConfig, 'ornament', ornId, part.reqPoints);
    if (!isUnlocked) {
      this.openUnlockModal('ornament', ornId, part);
      return;
    }

    this.treeConfig.slots[this.selectedSlot] = ornId;
    TalentService.saveChristmasTreeConfig(this.treeConfig, true);
    this.refreshState();
    this.renderStage();
    this.renderOrnamentPanel();
    this.showToast(`${part.icon} ${this.selectedSlot + 1}번 가지에 [${part.name}]을(를) 매달았어요!`);
  },

  clearSelectedSlot() {
    const unlockedCount = CHRISTMAS_EVENT_CONFIG.slotCountsByStage[this.treeConfig.stage - 1] || 0;
    if (unlockedCount === 0) return;
    this.treeConfig.slots[this.selectedSlot] = null;
    TalentService.saveChristmasTreeConfig(this.treeConfig, true);
    this.refreshState();
    this.renderStage();
    this.renderOrnamentPanel();
    this.showToast(`${this.selectedSlot + 1}번 가지 장식을 비웠어요.`);
  },

  selectGarland(garlandId) {
    const part = CHRISTMAS_TREE_PARTS.garlands[garlandId];
    if (!part) return;
    if (this.treeConfig.stage < part.reqStage) {
      this.showToast(`🔒 전구 가랜드는 ${part.reqStage}단계(12장)부터 사용할 수 있어요!`);
      return;
    }
    const isUnlocked = TalentService.isChristmasPartUnlocked(this.treeConfig, 'garland', garlandId, part.reqPoints);
    if (!isUnlocked) {
      this.openUnlockModal('garland', garlandId, part);
      return;
    }
    this.treeConfig.garland = garlandId;
    TalentService.saveChristmasTreeConfig(this.treeConfig, true);
    this.refreshState();
    this.renderStage();
    this.renderTopperAndGarlandPanel();
    this.showToast(`${part.icon} [${part.name}]을(를) 트리에 둘렀어요!`);
  },

  selectTopper(topperId) {
    const part = CHRISTMAS_TREE_PARTS.toppers[topperId];
    if (!part) return;
    if (this.treeConfig.stage < part.reqStage) {
      this.showToast(`🔒 꼭대기 장식은 영광의 ${part.reqStage}단계(35장)에 해금돼요!`);
      return;
    }
    const isUnlocked = TalentService.isChristmasPartUnlocked(this.treeConfig, 'topper', topperId, part.reqPoints);
    if (!isUnlocked) {
      this.openUnlockModal('topper', topperId, part);
      return;
    }
    this.treeConfig.topper = topperId;
    TalentService.saveChristmasTreeConfig(this.treeConfig, true);
    this.refreshState();
    this.renderStage();
    this.renderTopperAndGarlandPanel();
    this.showToast(`${part.icon} 트리 꼭대기에 [${part.name}]을(를) 올렸어요! ✨`);
  },

  selectPot(potId) {
    const part = CHRISTMAS_TREE_PARTS.pots[potId];
    if (!part) return;
    if (this.treeConfig.stage < part.reqStage) {
      this.showToast(`🔒 [${part.name}]은(는) ${part.reqStage}단계(22장)부터 해금돼요!`);
      return;
    }
    const isUnlocked = TalentService.isChristmasPartUnlocked(this.treeConfig, 'pot', potId, part.reqPoints);
    if (!isUnlocked) {
      this.openUnlockModal('pot', potId, part);
      return;
    }
    this.treeConfig.pot = potId;
    TalentService.saveChristmasTreeConfig(this.treeConfig, true);
    this.refreshState();
    this.renderStage();
    this.renderPotPanel();
    this.showToast(`${part.icon} [${part.name}]으로 멋지게 꾸몄어요!`);
  },

  // ==================== 관리자 테스트 도구 ====================
  adminAddSimChapters(delta) {
    this.simBonus.extraChapters += delta;
    this.refreshState();
    this.renderAll();
    this.showToast(`🧪 테스트 통독 +${delta}장 적용! (가상 합계 ${this.eventStats.eventChapters}장)`);
  },

  adminAddSimPoints(delta) {
    this.simBonus.extraPoints += delta;
    this.refreshState();
    this.renderAll();
    this.showToast(`🧪 테스트 장식 포인트 +${delta}P 적용! (현재 보유 ${this.eventStats.availablePoints}P)`);
  },

  adminMaxPreview() {
    this.simBonus.extraChapters = Math.max(this.simBonus.extraChapters, 35);
    this.simBonus.extraPoints = Math.max(this.simBonus.extraPoints, 70);
    const cfg = TalentService.getChristmasTreeConfig();
    cfg.planted = true;
    cfg.stage = 5;
    // 데모 배치에 쓰이는 기본 파츠 해금 반영 (남은 포인트로 다른 아이템 해금/차감도 바로 테스트 가능!)
    const demoParts = [
      'ornament:candy_cane', 'ornament:sock', 'ornament:gold_bell', 'ornament:gingerbread', 'ornament:mini_charles',
      'garland:rainbow', 'pot:gifts'
    ];
    cfg.unlockedParts = Array.from(new Set([...(cfg.unlockedParts || []), ...demoParts]));
    if (cfg.slots.every(s => !s)) {
      cfg.slots = ['red_ball', 'gold_ball', 'candy_cane', 'sock', 'gold_bell', 'gingerbread', 'red_ball', 'mini_charles'];
    }
    cfg.garland = cfg.garland === 'none' ? 'rainbow' : cfg.garland;
    cfg.pot = 'gifts';
    TalentService.saveChristmasTreeConfig(cfg, true);
    TalentService.grantChristmasTreeItem(true);
    this.refreshState();
    this.renderAll();
    this.spawnCelebrationBurst();
    this.showToast(`✨ [관리자 테스트] 5단계 풀해금 활성화! (남은 테스트 포인트 ${this.eventStats.availablePoints}P)`);
    this.loadForestGallery();
  },

  adminResetTree() {
    if (!confirm('현재 테스트 계정의 크리스마스 트리 설정을 초기 상태(미심기)로 리셋할까요?')) return;
    this.simBonus = { extraChapters: 0, extraPoints: 0 };
    const def = TalentService.getDefaultChristmasTreeConfig();
    TalentService.saveChristmasTreeConfig(def, true);
    TalentService.unequipItem('back_my_christmas_tree');
    this.refreshState();
    this.renderAll();
    this.showToast('🔄 트리 설정이 초기화되었습니다.');
    this.loadForestGallery();
  },

  // ==================== 렌더링 ====================
  renderAll() {
    this.renderSummary();

    const welcomeEl = document.getElementById('section-plant-welcome');
    const studioEl = document.getElementById('section-tree-studio');

    if (!this.treeConfig.planted) {
      if (welcomeEl) welcomeEl.style.display = 'block';
      if (studioEl) studioEl.style.display = 'none';
      const previewSlot = document.getElementById('plant-preview-slot');
      if (previewSlot) {
        const charlesStage = (typeof StorageService !== 'undefined' && StorageService.getCharlesStage) ? StorageService.getCharlesStage() : 3;
        const eq = { ...(TalentService.getEquipped ? TalentService.getEquipped() : {}), back: 'back_my_christmas_tree', _treeConfig: { stage: 1, pot: 'wood', slots: [] } };
        previewSlot.innerHTML = getCharlesVisual(charlesStage, 9, eq).svg;
      }
      return;
    }

    if (welcomeEl) welcomeEl.style.display = 'none';
    if (studioEl) studioEl.style.display = 'block';

    this.renderStage();
    this.renderGrowPanel();
    this.renderOrnamentPanel();
    this.renderTopperAndGarlandPanel();
    this.renderPotPanel();
  },

  renderSummary() {
    const chEl = document.getElementById('stat-event-chapters');
    const stEl = document.getElementById('stat-tree-stage');
    const ptEl = document.getElementById('stat-deco-points');
    if (chEl) chEl.textContent = `${this.eventStats.eventChapters}장`;
    if (stEl) stEl.textContent = this.treeConfig.planted ? `Lv.${this.treeConfig.stage}` : '미심기';
    if (ptEl) ptEl.textContent = `${this.eventStats.totalPoints}P`;
  },

  renderStage() {
    const canvas = document.getElementById('tree-stage-canvas');
    if (!canvas) return;

    const stage = this.treeConfig.stage;
    const stageMeta = STAGE_META[stage - 1] || STAGE_META[0];
    const pillEl = document.getElementById('stage-level-pill');
    if (pillEl) pillEl.textContent = `${stageMeta.icon} Lv.${stage} ${stageMeta.title.split('·')[1].trim()}`;

    if (this.viewMode === 'tree_only') {
      canvas.innerHTML = renderCustomChristmasTreeSvg(this.treeConfig, 9, { maxWidth: '224px' });
    } else {
      const charlesStage = (typeof StorageService !== 'undefined' && StorageService.getCharlesStage) ? StorageService.getCharlesStage() : 3;
      const baseEq = (typeof TalentService !== 'undefined' && TalentService.getEquipped) ? TalentService.getEquipped() : {};
      const previewEq = {
        ...baseEq,
        back: 'back_my_christmas_tree',
        _treeConfig: this.treeConfig
      };
      canvas.innerHTML = getCharlesVisual(charlesStage, 9, previewEq).svg;
    }

    // 성장 가능 배너
    const upBanner = document.getElementById('stage-upgrade-banner');
    const upLabel = document.getElementById('upgrade-target-label');
    if (upBanner && upLabel) {
      if (this.eventStats.maxUnlockedStage > stage) {
        upBanner.style.display = 'block';
        upLabel.textContent = `${this.eventStats.maxUnlockedStage}단계`;
      } else {
        upBanner.style.display = 'none';
      }
    }

    // 진행도 바
    const thresholds = CHRISTMAS_EVENT_CONFIG.stageThresholds;
    const progText = document.getElementById('stage-progress-text');
    const progRatio = document.getElementById('stage-progress-ratio');
    const progFill = document.getElementById('stage-progress-fill');
    if (stage >= 5) {
      if (progText) progText.textContent = '✨ 최고 5단계 별빛 트리를 완성했어요!';
      if (progRatio) progRatio.textContent = `${this.eventStats.eventChapters} / 35장`;
      if (progFill) progFill.style.width = '100%';
    } else {
      const nextReq = thresholds[stage];
      const rem = Math.max(0, nextReq - this.eventStats.eventChapters);
      const pct = Math.min(100, Math.round((this.eventStats.eventChapters / nextReq) * 100));
      if (progText) {
        progText.textContent = rem === 0
          ? `🌟 ${stage + 1}단계 성장 조건 달성! 위 버튼을 눌러주세요!`
          : `다음 ${stage + 1}단계 성장까지 ${rem}장 남았어요`;
      }
      if (progRatio) progRatio.textContent = `${this.eventStats.eventChapters} / ${nextReq}장`;
      if (progFill) progFill.style.width = `${pct}%`;
    }

    // 장착 버튼 상태
    const equipBtn = document.getElementById('btn-equip-tree');
    if (equipBtn) {
      const curEq = TalentService.getEquipped();
      const isEquipped = curEq.back === 'back_my_christmas_tree';
      equipBtn.classList.toggle('equipped', isEquipped);
      equipBtn.textContent = isEquipped
        ? '✅ 찰스 등 뒤에 장착 중! (누르면 해제)'
        : '✨ 찰스 등 뒤에 내 트리 장착하기';
    }

    this.renderSlotOverlay();
  },

  renderSlotOverlay() {
    const overlay = document.getElementById('tree-slot-overlay');
    const svg = document.querySelector('#tree-stage-canvas svg');
    if (!overlay || !svg) return;

    if (this.activeTab !== 'ornaments') {
      overlay.style.display = 'none';
      return;
    }

    const vb = (svg.getAttribute('viewBox') || '-22.5 -76.5 261 265.5').split(/\s+/).map(Number);
    if (vb.length !== 4 || vb.some(isNaN)) {
      overlay.style.display = 'none';
      return;
    }

    // SVG 렌더링 영역 기준으로 정확히 오버레이 크기 동기화
    const scale = 9;
    const [vbX, vbY, vbW, vbH] = vb;
    overlay.style.display = 'block';

    const stage = this.treeConfig.stage;
    const isWithCharles = this.viewMode === 'with_charles';
    let html = '';
    CHRISTMAS_TREE_SLOTS.forEach(slotMeta => {
      if (stage < slotMeta.minStage) return;
      const pos = (typeof getChristmasSlotPosition === 'function')
        ? getChristmasSlotPosition(slotMeta.index, stage, isWithCharles)
        : { x: slotMeta.x, y: slotMeta.y };
      const pxX = pos.x * scale;
      const pxY = pos.y * scale;
      const leftPct = (((pxX - vbX) / vbW) * 100).toFixed(2);
      const topPct = (((pxY - vbY) / vbH) * 100).toFixed(2);
      const isSelected = this.selectedSlot === slotMeta.index;
      const isFilled = !!this.treeConfig.slots[slotMeta.index];
      html += `
        <button type="button"
                class="slot-pin-btn ${isSelected ? 'selected' : ''} ${isFilled ? 'filled' : ''}"
                style="left: ${leftPct}%; top: ${topPct}%;"
                onclick="ChristmasEventApp.selectSlot(${slotMeta.index})"
                title="${slotMeta.index + 1}번 가지 (${slotMeta.label})">
          ${slotMeta.index + 1}
        </button>
      `;
    });
    overlay.innerHTML = html;
  },

  renderGrowPanel() {
    const listEl = document.getElementById('growth-roadmap-list');
    if (listEl) {
      listEl.innerHTML = STAGE_META.map(m => {
        const isReached = this.eventStats.eventChapters >= m.req;
        const isCurrent = this.treeConfig.stage === m.stage;
        return `
          <div class="roadmap-item ${isReached ? 'reached' : ''} ${isCurrent ? 'current' : ''}">
            <div class="roadmap-badge">${m.icon}</div>
            <div class="roadmap-info">
              <div class="roadmap-title">${m.title}</div>
              <div class="roadmap-sub">${m.unlockDesc}</div>
            </div>
            <div class="roadmap-req">${isReached ? '✓ 달성' : `${m.req}장`}</div>
          </div>
        `;
      }).join('');
    }

    const periodTag = document.getElementById('period-status-tag');
    if (periodTag) {
      periodTag.textContent = this.eventStats.isActivePeriod
        ? '12/01 ~ 12/31 진행 중 ✨'
        : '12/01 ~ 12/31 오픈 예정';
    }

    const cheerTag = document.getElementById('cheer-today-tag');
    if (cheerTag) {
      cheerTag.textContent = `오늘 말씀 편지 ${this.eventStats.todayCheerCount}/${this.eventStats.dailyCheerCap}`;
    }

    const breakEl = document.getElementById('point-breakdown');
    if (breakEl) {
      const extraTxt = this.eventStats.extraPoints > 0 ? ` + 테스트 ${this.eventStats.extraPoints}P` : '';
      breakEl.textContent = `보유 ${this.eventStats.availablePoints}P · 총 획득 ${this.eventStats.totalEarnedPoints}P · 사용 ${this.eventStats.spentPoints}P (말씀 편지 ${this.eventStats.cheerPoints}P + 통독 ${this.eventStats.bonusReadPoints}P${extraTxt})`;
    }
  },

  renderOrnamentPanel() {
    const stage = this.treeConfig.stage;
    const unlockedCount = CHRISTMAS_EVENT_CONFIG.slotCountsByStage[stage - 1] || 0;
    const countEl = document.getElementById('unlocked-slots-count');
    if (countEl) countEl.textContent = String(unlockedCount);

    const ptEl = document.getElementById('ornament-points-chip');
    if (ptEl) ptEl.textContent = `보유 포인트 ${this.eventStats.availablePoints}P`;

    // 8슬롯 선택 칩
    const pillsEl = document.getElementById('ornament-slot-pills');
    if (pillsEl) {
      pillsEl.innerHTML = CHRISTMAS_TREE_SLOTS.map(s => {
        const locked = stage < s.minStage;
        const selected = !locked && this.selectedSlot === s.index;
        const ornId = this.treeConfig.slots[s.index];
        const orn = ornId ? CHRISTMAS_TREE_PARTS.ornaments[ornId] : null;
        return `
          <button type="button"
                  class="slot-pill-btn ${locked ? 'locked' : ''} ${selected ? 'selected' : ''}"
                  onclick="ChristmasEventApp.selectSlot(${s.index})">
            <span class="slot-pill-ico">${locked ? '🔒' : (orn ? orn.icon : '➕')}</span>
            <span>${locked ? `Lv.${s.minStage}` : `#${s.index + 1}`}</span>
          </button>
        `;
      }).join('');
    }

    // 7종 오너먼트 팔레트 (해금 시 포인트 소진 반영)
    const gridEl = document.getElementById('ornament-palette-grid');
    if (gridEl) {
      const currentOrnId = this.treeConfig.slots[this.selectedSlot];
      const avail = this.eventStats.availablePoints;
      gridEl.innerHTML = Object.values(CHRISTMAS_TREE_PARTS.ornaments).map(part => {
        const isUnlocked = TalentService.isChristmasPartUnlocked(this.treeConfig, 'ornament', part.id, part.reqPoints);
        const canAfford = avail >= part.reqPoints;
        const stageBlocked = unlockedCount === 0;
        const locked = stageBlocked || (!isUnlocked && !canAfford);
        const canUnlock = !stageBlocked && !isUnlocked && canAfford;
        const active = !stageBlocked && isUnlocked && currentOrnId === part.id;
        const previewSvg = (typeof getChristmasPartIconSvg === 'function')
          ? getChristmasPartIconSvg('ornament', part.id)
          : part.icon;

        let badgeText = '기본 제공';
        if (stageBlocked) badgeText = 'Lv.2 개방';
        else if (active) badgeText = '✓ 장착 중';
        else if (isUnlocked) badgeText = part.reqPoints === 0 ? '기본 제공' : '보유 중';
        else if (canUnlock) badgeText = `🔓 ${part.reqPoints}P 해금`;
        else badgeText = `🔒 ${part.reqPoints}P 필요`;

        return `
          <button type="button"
                  class="part-card ${locked ? 'locked' : ''} ${canUnlock ? 'can-unlock' : ''} ${active ? 'active' : ''}"
                  onclick="ChristmasEventApp.selectOrnament('${part.id}')">
            <div class="part-preview-box">${previewSvg}</div>
            <div class="part-name">${part.name}</div>
            <span class="part-req-tag">${badgeText}</span>
          </button>
        `;
      }).join('');
    }
  },

  renderTopperAndGarlandPanel() {
    const stage = this.treeConfig.stage;
    const avail = this.eventStats.availablePoints;

    const gBadge = document.getElementById('garland-stage-badge');
    if (gBadge) {
      gBadge.textContent = stage >= 3 ? '✓ 개방됨' : '🔒 3단계 해금';
      gBadge.classList.toggle('unlocked', stage >= 3);
    }

    const gGrid = document.getElementById('garland-palette-grid');
    if (gGrid) {
      gGrid.innerHTML = Object.values(CHRISTMAS_TREE_PARTS.garlands).map(part => {
        const stageBlocked = stage < part.reqStage;
        const isUnlocked = TalentService.isChristmasPartUnlocked(this.treeConfig, 'garland', part.id, part.reqPoints);
        const canAfford = avail >= part.reqPoints;
        const locked = stageBlocked || (!isUnlocked && !canAfford);
        const canUnlock = !stageBlocked && !isUnlocked && canAfford;
        const active = !stageBlocked && isUnlocked && this.treeConfig.garland === part.id;

        let reqText = '기본 제공';
        if (stageBlocked) reqText = `🔒 Lv.${part.reqStage} 필요`;
        else if (active) reqText = '✓ 적용 중';
        else if (isUnlocked) reqText = part.reqPoints === 0 ? '기본 제공' : '보유 중';
        else if (canUnlock) reqText = `🔓 ${part.reqPoints}P 해금`;
        else reqText = `🔒 ${part.reqPoints}P 필요`;

        return `
          <button type="button"
                  class="part-card ${locked ? 'locked' : ''} ${canUnlock ? 'can-unlock' : ''} ${active ? 'active' : ''}"
                  onclick="ChristmasEventApp.selectGarland('${part.id}')">
            <div class="part-preview-box">${part.icon}</div>
            <div class="part-name">${part.name}</div>
            <span class="part-req-tag">${reqText}</span>
          </button>
        `;
      }).join('');
    }

    const tBadge = document.getElementById('topper-stage-badge');
    if (tBadge) {
      tBadge.textContent = stage >= 5 ? '✓ 개방됨' : '🔒 5단계 해금';
      tBadge.classList.toggle('unlocked', stage >= 5);
    }

    const tGrid = document.getElementById('topper-palette-grid');
    if (tGrid) {
      tGrid.innerHTML = Object.values(CHRISTMAS_TREE_PARTS.toppers).map(part => {
        const stageBlocked = stage < part.reqStage;
        const isUnlocked = TalentService.isChristmasPartUnlocked(this.treeConfig, 'topper', part.id, part.reqPoints);
        const canAfford = avail >= part.reqPoints;
        const locked = stageBlocked || (!isUnlocked && !canAfford);
        const canUnlock = !stageBlocked && !isUnlocked && canAfford;
        const active = !stageBlocked && isUnlocked && this.treeConfig.topper === part.id;
        const previewSvg = (typeof getChristmasPartIconSvg === 'function')
          ? getChristmasPartIconSvg('topper', part.id)
          : part.icon;

        let reqText = '기본 제공';
        if (stageBlocked) reqText = `🔒 Lv.${part.reqStage} 필요`;
        else if (active) reqText = '✓ 적용 중';
        else if (isUnlocked) reqText = part.reqPoints === 0 ? '기본 제공' : '보유 중';
        else if (canUnlock) reqText = `🔓 ${part.reqPoints}P 해금`;
        else reqText = `🔒 ${part.reqPoints}P 필요`;

        return `
          <button type="button"
                  class="part-card ${locked ? 'locked' : ''} ${canUnlock ? 'can-unlock' : ''} ${active ? 'active' : ''}"
                  onclick="ChristmasEventApp.selectTopper('${part.id}')">
            <div class="part-preview-box">${previewSvg}</div>
            <div class="part-name">${part.name}</div>
            <span class="part-req-tag">${reqText}</span>
          </button>
        `;
      }).join('');
    }
  },

  renderPotPanel() {
    const stage = this.treeConfig.stage;
    const avail = this.eventStats.availablePoints;

    const pBadge = document.getElementById('pot-stage-badge');
    if (pBadge) {
      pBadge.textContent = stage >= 4 ? '✓ 개방됨' : '🔒 4단계 해금';
      pBadge.classList.toggle('unlocked', stage >= 4);
    }

    const pGrid = document.getElementById('pot-palette-grid');
    if (pGrid) {
      pGrid.innerHTML = Object.values(CHRISTMAS_TREE_PARTS.pots).map(part => {
        const stageBlocked = stage < part.reqStage;
        const isUnlocked = TalentService.isChristmasPartUnlocked(this.treeConfig, 'pot', part.id, part.reqPoints);
        const canAfford = avail >= part.reqPoints;
        const locked = stageBlocked || (!isUnlocked && !canAfford);
        const canUnlock = !stageBlocked && !isUnlocked && canAfford;
        const active = !stageBlocked && isUnlocked && this.treeConfig.pot === part.id;

        let reqText = '기본 제공';
        if (stageBlocked) reqText = `🔒 Lv.${part.reqStage} 필요`;
        else if (active) reqText = '✓ 적용 중';
        else if (isUnlocked) reqText = part.reqPoints === 0 ? '기본 제공' : '보유 중';
        else if (canUnlock) reqText = `🔓 ${part.reqPoints}P 해금`;
        else reqText = `🔒 ${part.reqPoints}P 필요`;

        return `
          <button type="button"
                  class="part-card ${locked ? 'locked' : ''} ${canUnlock ? 'can-unlock' : ''} ${active ? 'active' : ''}"
                  onclick="ChristmasEventApp.selectPot('${part.id}')">
            <div class="part-preview-box">${part.icon}</div>
            <div class="part-name">${part.name}</div>
            <span class="part-req-tag">${reqText}</span>
          </button>
        `;
      }).join('');
    }
  },

  // ==================== 서원경 청년부 크리스마스 숲 갤러리 ====================
  async loadForestGallery() {
    const gridEl = document.getElementById('forest-gallery-grid');
    const countEl = document.getElementById('forest-count-badge');
    if (!gridEl) return;

    try {
      let users = [];
      if (typeof AuthService !== 'undefined') {
        users = AuthService.getAllUsers ? await AuthService.getAllUsers() : AuthService.getAllUsersLocal();
      }
      if (!users || users.length === 0) users = [this.currentUser];

      const userIds = users.map(u => u.id).filter(Boolean);
      const statesMap = (typeof StorageService !== 'undefined' && StorageService.getAllUsersStates)
        ? await StorageService.getAllUsersStates(userIds)
        : {};

      const myId = String(this.currentUser ? this.currentUser.id : '').toLowerCase();
      const entries = [];

      users.forEach(u => {
        const st = statesMap[u.id] || {};
        const tree = (String(u.id).toLowerCase() === myId)
          ? this.treeConfig
          : st.christmasTree;
        if (tree && tree.planted) {
          const ornCount = Array.isArray(tree.slots) ? tree.slots.filter(Boolean).length : 0;
          entries.push({
            user: u,
            stage: st.stage || 1,
            equipped: st.equipped || {},
            tree,
            ornCount,
            isMe: String(u.id).toLowerCase() === myId
          });
        }
      });

      entries.sort((a, b) => {
        if (a.isMe && !b.isMe) return -1;
        if (!a.isMe && b.isMe) return 1;
        if ((b.tree.stage || 1) !== (a.tree.stage || 1)) return (b.tree.stage || 1) - (a.tree.stage || 1);
        return b.ornCount - a.ornCount;
      });

      if (countEl) countEl.textContent = `${entries.length}그루`;

      if (entries.length === 0) {
        gridEl.innerHTML = `<div class="forest-empty">아직 심어진 트리가 없어요! 첫 번째 크리스마스 나무를 심어 보세요 🌱✨</div>`;
        return;
      }

      gridEl.innerHTML = entries.map(entry => {
        const name = entry.user.nickname || entry.user.name || entry.user.id;
        const eq = {
          ...(entry.equipped || {}),
          back: 'back_my_christmas_tree',
          _treeConfig: entry.tree
        };
        const visual = getCharlesVisual(entry.stage, 6, eq);
        const cheerBtnHtml = entry.isMe
          ? `<div class="forest-meta" style="color:#facc15;font-weight:800;">✨ 나의 트리</div>`
          : `<button type="button" class="btn-forest-cheer" onclick="ChristmasEventApp.goSendVerseLetter('${this.escapeHtml(entry.user.id)}', '${this.escapeHtml(name)}')">💌 말씀 편지 보내기</button>`;

        return `
          <div class="forest-card ${entry.isMe ? 'is-me' : ''}">
            <div class="forest-avatar">${visual.svg}</div>
            <div class="forest-name">${this.escapeHtml(name)}</div>
            <div class="forest-meta">Lv.${entry.tree.stage || 1} 트리 · 장식 ${entry.ornCount}개</div>
            ${cheerBtnHtml}
          </div>
        `;
      }).join('');
    } catch (err) {
      console.warn('🎄 Forest gallery load error:', err);
      gridEl.innerHTML = `<div class="forest-empty">크리스마스 숲 정보를 불러오지 못했어요 ❄️</div>`;
    }
  },

  // 크리스마스 숲에서 지체에게 바로 말씀 편지 보내기 화면으로 이동
  goSendVerseLetter(targetUserId, targetName) {
    const q = new URLSearchParams({
      sendVerseTo: String(targetUserId || ''),
      sendVerseName: String(targetName || '')
    });
    window.location.href = `index.html?${q.toString()}`;
  },

  async cheerForestFriend(targetUserId, targetName) {
    const now = Date.now();
    if (this.lastCheerTimes[targetUserId] && now - this.lastCheerTimes[targetUserId] < 3000) {
      this.showToast('방금 응원을 보냈어요! 잠시 후 다시 보낼 수 있어요 🌿');
      return;
    }
    this.lastCheerTimes[targetUserId] = now;

    const senderName = (this.currentUser && (this.currentUser.nickname || this.currentUser.name)) || '친구';
    const cheerTitle = `띵동~${senderName}님이 응원과 함께 풀을 보냈어요~!!`;
    const cheerContent = `${senderName}님이 성도님의 찰스를 위한 싱싱한 풀 🌿과 따뜻한 사랑의 응원을 보냈어요!\n오늘도 주님의 말씀 안에서 힘을 얻고 승리하세요! 🐑✨`;

    // 크리스마스 응원 포인트 적립 (12/01~12/31 또는 관리자 테스트 모드 허용)
    const res = TalentService.recordCheerForChristmas(targetUserId, {
      forceAllowOutsidePeriod: this.isAdminMode
    });

    if (typeof supabaseClient !== 'undefined' && supabaseClient && targetUserId) {
      try {
        await supabaseClient.from('admin_messages').insert([{
          target_type: 'USER',
          target_user_id: String(targetUserId),
          title: cheerTitle,
          content: cheerContent,
          sender_name: senderName
        }]);
      } catch (e) {
        console.warn('Forest cheer send error:', e);
      }
    }

    this.refreshState();
    this.renderSummary();
    this.renderGrowPanel();
    this.renderOrnamentPanel();
    this.renderTopperAndGarlandPanel();
    this.renderPotPanel();

    if (res && res.awarded) {
      this.showToast(`🌿 ${targetName}님께 응원 완료! 🎄 장식 포인트 +1P (오늘 ${res.todayCount}/${res.dailyCap})`);
    } else if (res && res.reason === 'daily_cap_reached') {
      this.showToast(`🌿 ${targetName}님께 응원을 보냈어요! (오늘 장식 포인트 3/3 모두 획득 완료)`);
    } else if (res && res.reason === 'already_cheered_today') {
      this.showToast(`🌿 ${targetName}님께 응원을 보냈어요! (오늘은 이미 포인트 적립된 친구예요)`);
    } else {
      this.showToast(`🌿 ${targetName}님께 따뜻한 응원과 풀을 보냈어요!`);
    }
  },

  spawnCelebrationBurst() {
    const emojis = ['🎄', '✨', '⭐', '❄️', '🎁', '🐑'];
    const cx = window.innerWidth / 2;
    const cy = Math.min(340, window.innerHeight * 0.4);
    for (let i = 0; i < 12; i++) {
      const el = document.createElement('div');
      el.textContent = emojis[i % emojis.length];
      const angle = (Math.PI * 2 * i) / 12;
      const dist = 55 + Math.random() * 55;
      el.style.cssText = `
        position: fixed;
        left: ${cx}px;
        top: ${cy}px;
        font-size: 22px;
        pointer-events: none;
        z-index: 9999;
        transition: transform 0.9s cubic-bezier(0.18, 0.85, 0.32, 1), opacity 0.9s ease-out;
        transform: translate(-50%, -50%) scale(0.5);
        opacity: 1;
      `;
      document.body.appendChild(el);
      requestAnimationFrame(() => {
        el.style.transform = `translate(calc(-50% + ${(Math.cos(angle) * dist).toFixed(0)}px), calc(-50% + ${(Math.sin(angle) * dist - 20).toFixed(0)}px)) scale(1.25)`;
        el.style.opacity = '0';
      });
      setTimeout(() => el.remove(), 950);
    }
  },

  showToast(msg) {
    const el = document.getElementById('xmas-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      el.classList.remove('show');
    }, 2800);
  },

  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
};

document.addEventListener('DOMContentLoaded', () => {
  ChristmasEventApp.init();
});
