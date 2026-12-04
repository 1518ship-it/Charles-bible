/**
 * Charles' Bible - 메인 애플리케이션 제어 로직 (App Controller with In-App Bible Reader)
 */

document.addEventListener('DOMContentLoaded', () => {
  App.init();
});

const App = {
  APP_VERSION: 'v10.2',
  VAPID_PUBLIC_KEY: 'BD5ilC2mZpYVNuRbG5Lj14lVMm3XM0Blxb675Nwy8o1CFnG4EzWb0JwFQHRHk8FZrtFPN5ZN2cCRWJi9XNBTGW0',
  activeTab: 'home',
  currentTestament: 'NT', // 이번 테스트 버전 기본 신약
  searchKeyword: '',
  
  // 성경 본문 읽기 상태
  currentReadingBookId: 'MAT', // 기본 신약(마태복음)
  currentReadingChapter: 1,
  readerFontSize: 16,
  hasAutoMarkedThisSession: false,

  // 내 정보 달력 상태
  calendarYear: new Date().getFullYear(),
  calendarMonth: new Date().getMonth() + 1,
  selectedDateStr: null,

  // 양떼목장 소그룹 및 커스텀 순서 상태
  activePastureGroup: 'all',
  pastureGroupByCell: false,
  pastureEditingOrderList: [],
  currentFriendDetailId: null,

  // 말씀 하이라이트 & 묵상 노트 상태
  selectedVerse: null,
  notesHubFilter: 'all',
  editingNoteTarget: null,

  async init() {
    console.log(`🐑 Charles Bible App Version: ${this.APP_VERSION}`);
    this.selectedDateStr = StorageService.getTodayDateStr();
    if (typeof StorageService !== 'undefined') {
      this.activePastureGroup = StorageService.getPastureActiveGroup();
      this.pastureGroupByCell = StorageService.getPastureGroupByCell();
    }
    if (typeof BibleNotesService !== 'undefined') {
      BibleNotesService.init();
    }
    this.initAuth();
    this.loadSavedFontSize();
    this.bindEvents();
    this.applySavedTheme();

    this.renderAll();
    this.updateUnreadNotificationDot();

    // 저장된 말씀 카드 개수 뱃지 최신화
    const savedCountEl = document.getElementById('inbox-saved-cards-count');
    if (savedCountEl && typeof StorageService !== 'undefined' && StorageService.getSavedVerseCards) {
      savedCountEl.textContent = String(StorageService.getSavedVerseCards().length);
    }
    this.updateBibleNotesSummary();

    // ☁️ 이미 로그인된 사용자의 경우 Supabase에서 최신 통독 진행도 및 오늘 읽은 장수 실시간 동기화
    if (AuthService.isAuthenticated()) {
      if (AuthService.touchCurrentUserLogin) {
        AuthService.touchCurrentUserLogin();
      }
      try {
        await StorageService.syncFromCloud();
        this.renderAll();
        console.log('☁️ [초기화] Supabase로부터 최신 통독 진행도 및 오늘 읽은 장수가 동기화되었습니다.');
      } catch (err) {
        console.warn('초기 클라우드 동기화 건너뜀 (로컬 스토리지 사용):', err);
      }
    }

    // 🔔 모바일 웹앱(PWA) 서비스 워커 및 푸시 알림 초기화
    this.initServiceWorkerAndPush();

    // 🔔 로그인된 사용자에게 푸시 알람 동의 안내 팝업 & 말씀 카드 오픈 안내 팝업 표시
    if (AuthService.isAuthenticated()) {
      setTimeout(() => {
        this.checkAndShowPushPromptModal();
        this.checkAndShowVerseCardLaunchModal();
      }, 600);
    }

    // 📢 운영자 전체 공지 및 1:1 쪽지 조회 & 알림 뱃지 업데이트 (30초 폴링 + 리얼타임 감지)
    this.fetchCloudAdminMessages();
    this.setupRealtimeMessages();
    setInterval(() => {
      this.fetchCloudAdminMessages();
    }, 30000);

    // 사용자가 창에 다시 집중했을 때 즉시 최신 메시지 갱신 및 자정 경과 상태(스트릭, 게이지, 찰스) 리렌더링
    const handleReactivation = () => {
      this.fetchCloudAdminMessages();
      this.updatePushPermButtonUI();
      this.syncPushSubscriptionIfGranted();
      this.renderAll();
    };
    window.addEventListener('focus', handleReactivation);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) handleReactivation();
    });

    // 👑 운영자 관련 메뉴 제어: ?admin=true 파라미터 또는 관리자 권한이 있을 때만 노출
    const urlParams = new URLSearchParams(window.location.search);
    const adminLinkBtn = document.getElementById('btn-admin-link');
    const itemTestLinkBtn = document.getElementById('btn-item-test-link');
    const isAdmin = (urlParams.get('admin') === 'true' || urlParams.get('admin') === '1' || localStorage.getItem('charles_admin_unlocked') === 'true');
    if (adminLinkBtn) {
      adminLinkBtn.style.display = isAdmin ? 'block' : 'none';
    }
    if (itemTestLinkBtn) {
      itemTestLinkBtn.style.display = isAdmin ? 'block' : 'none';
    }

    // 푸시 알림 클릭으로 진입한 경우 (?openMessages=1) 즉시 소식 및 알림 모달 오픈
    if (urlParams.get('openMessages') === '1' && AuthService.isAuthenticated()) {
      setTimeout(() => {
        const msgOverlay = document.getElementById('message-modal-overlay');
        if (msgOverlay) {
          msgOverlay.style.display = 'flex';
          this.updatePushPermButtonUI();
          this.renderNotifications();
        }
      }, 400);
    }

    // 크리스마스 숲 등에서 말씀 편지 보내기 링크로 진입한 경우 (?sendVerseTo=...)
    const sendVerseTo = urlParams.get('sendVerseTo');
    if (sendVerseTo && AuthService.isAuthenticated()) {
      const sendVerseName = urlParams.get('sendVerseName') || sendVerseTo;
      setTimeout(() => {
        this.openSendVerseModal({ recipientId: sendVerseTo, recipientName: sendVerseName });
        try {
          const cleanUrl = window.location.pathname;
          window.history.replaceState({}, document.title, cleanUrl);
        } catch (e) {}
      }, 450);
    }
  },

  loadSavedFontSize() {
    const saved = localStorage.getItem('charles_reader_font_size');
    if (saved) {
      this.readerFontSize = parseInt(saved, 10) || 16;
      document.documentElement.style.setProperty('--reader-font-size', `${this.readerFontSize}px`);
    }
  },

  // ==================== 인증 및 게이트웨이 (로그인 / 회원가입) ====================
  initAuth() {
    const gateOverlay = document.getElementById('gate-overlay');
    if (!AuthService.isAuthenticated()) {
      gateOverlay.style.display = 'flex';
    } else {
      gateOverlay.style.display = 'none';
    }

    const viewLogin = document.getElementById('gate-view-login');
    const viewSignup = document.getElementById('gate-view-signup');
    const btnSwitchToSignup = document.getElementById('btn-switch-to-signup');
    const btnSwitchToLogin = document.getElementById('btn-switch-to-login');

    const loginForm = document.getElementById('gate-login-form');
    const signupForm = document.getElementById('gate-signup-form');
    const loginErrText = document.getElementById('login-error-text');
    const signupErrText = document.getElementById('signup-error-text');
    const gateModal = document.querySelector('.gate-modal');

    // 로그인 <-> 회원가입 화면 전환
    if (btnSwitchToSignup) {
      btnSwitchToSignup.addEventListener('click', () => {
        if (loginErrText) loginErrText.classList.remove('active');
        if (viewLogin) viewLogin.classList.remove('active');
        if (viewSignup) viewSignup.classList.add('active');
      });
    }

    if (btnSwitchToLogin) {
      btnSwitchToLogin.addEventListener('click', () => {
        if (signupErrText) signupErrText.classList.remove('active');
        if (viewSignup) viewSignup.classList.remove('active');
        if (viewLogin) viewLogin.classList.add('active');
      });
    }

    // 아이디 중복확인 버튼 및 상태 관리
    let isIdChecked = false;
    let checkedIdValue = '';
    const signupIdInput = document.getElementById('signup-id-input');
    const btnCheckDupId = document.getElementById('btn-check-duplicate-id');
    const signupIdMsg = document.getElementById('signup-id-msg');

    if (signupIdInput) {
      signupIdInput.addEventListener('input', () => {
        isIdChecked = false;
        if (signupIdMsg) {
          signupIdMsg.className = 'field-feedback';
          signupIdMsg.textContent = '';
        }
      });
    }

    if (btnCheckDupId) {
      btnCheckDupId.addEventListener('click', async () => {
        const idVal = signupIdInput ? signupIdInput.value.trim() : '';
        btnCheckDupId.disabled = true;
        btnCheckDupId.textContent = '확인중...';
        try {
          const check = await AuthService.checkIdAvailability(idVal);
          if (signupIdMsg) {
            if (check.available) {
              signupIdMsg.className = 'field-feedback success active';
              signupIdMsg.textContent = check.message;
              isIdChecked = true;
              checkedIdValue = idVal;
            } else {
              signupIdMsg.className = 'field-feedback error active';
              signupIdMsg.textContent = check.error;
              isIdChecked = false;
            }
          }
        } finally {
          btnCheckDupId.disabled = false;
          btnCheckDupId.textContent = '중복확인';
        }
      });
    }

    // 닉네임 중복확인 버튼 및 상태 관리
    let isNickChecked = false;
    let checkedNickValue = '';
    const signupNickInput = document.getElementById('signup-nickname-input');
    const btnCheckDupNick = document.getElementById('btn-check-duplicate-nick');
    const signupNickMsg = document.getElementById('signup-nick-msg');

    if (signupNickInput) {
      signupNickInput.addEventListener('input', () => {
        isNickChecked = false;
        if (signupNickMsg) {
          signupNickMsg.className = 'field-feedback';
          signupNickMsg.textContent = '';
        }
      });
    }

    if (btnCheckDupNick) {
      btnCheckDupNick.addEventListener('click', async () => {
        const nickVal = signupNickInput ? signupNickInput.value.trim() : '';
        btnCheckDupNick.disabled = true;
        btnCheckDupNick.textContent = '확인중...';
        try {
          const check = await AuthService.checkNicknameAvailability(nickVal);
          if (signupNickMsg) {
            if (check.available) {
              signupNickMsg.className = 'field-feedback success active';
              signupNickMsg.textContent = check.message;
              isNickChecked = true;
              checkedNickValue = nickVal;
            } else {
              signupNickMsg.className = 'field-feedback error active';
              signupNickMsg.textContent = check.error;
              isNickChecked = false;
            }
          }
        } finally {
          btnCheckDupNick.disabled = false;
          btnCheckDupNick.textContent = '중복확인';
        }
      });
    }

    // 패스워드 8자 이상 실시간 체크
    const signupPwInput = document.getElementById('signup-pw-input');
    const signupPwMsg = document.getElementById('signup-pw-msg');
    if (signupPwInput && signupPwMsg) {
      signupPwInput.addEventListener('input', () => {
        const pwVal = signupPwInput.value;
        if (!pwVal) {
          signupPwMsg.className = 'field-feedback';
          signupPwMsg.textContent = '';
        } else if (pwVal.length < 8) {
          signupPwMsg.className = 'field-feedback error active';
          signupPwMsg.textContent = `패스워드는 8자 이상이어야 합니다. (현재 ${pwVal.length}자)`;
        } else {
          signupPwMsg.className = 'field-feedback success active';
          signupPwMsg.textContent = '✓ 8자 이상 충족되었습니다.';
        }
      });
    }

    // 로그인 폼 제출
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const idInput = document.getElementById('login-id-input');
        const pwInput = document.getElementById('login-pw-input');
        const submitBtn = loginForm.querySelector('button[type="submit"]');

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = '로그인 중...';
        }

        try {
          const result = await AuthService.login(idInput.value, pwInput.value);
          if (result.success) {
            if (loginErrText) loginErrText.classList.remove('active');
            gateOverlay.style.display = 'none';

            // 로그인 직후 최신 클라우드 통독 데이터 동기화 완료 대기 후 렌더링
            try {
              await StorageService.syncFromCloud(result.user.id);
            } catch (syncErr) {
              console.warn('로그인 클라우드 동기화 경고:', syncErr);
            }

            this.renderAll();
            this.fetchCloudAdminMessages();
            this.syncPushSubscriptionIfGranted();
            setTimeout(() => {
              this.checkAndShowPushPromptModal();
              this.checkAndShowVerseCardLaunchModal();
            }, 500);
            const callName = AuthService.getUserCallName(result.user);
            this.showToast(`환영합니다, ${callName}!`);
          } else {
            if (loginErrText) {
              loginErrText.textContent = result.error;
              loginErrText.classList.add('active');
            }
            if (gateModal) {
              gateModal.classList.remove('shake');
              void gateModal.offsetWidth;
              gateModal.classList.add('shake');
            }
          }
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = '로그인';
          }
        }
      });
    }

    // 회원가입 폼 제출
    if (signupForm) {
      signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const idVal = signupIdInput ? signupIdInput.value.trim() : '';
        const pwVal = signupPwInput ? signupPwInput.value : '';
        const cellInput = document.getElementById('signup-cell-input');
        const nameInput = document.getElementById('signup-name-input');
        const nicknameInput = document.getElementById('signup-nickname-input');
        const codeInput = document.getElementById('signup-code-input');
        const submitBtn = signupForm.querySelector('button[type="submit"]');

        // 아이디 중복확인 미수행 체크
        if (!isIdChecked || checkedIdValue !== idVal) {
          const check = await AuthService.checkIdAvailability(idVal);
          if (!check.available) {
            if (signupErrText) {
              signupErrText.textContent = check.error;
              signupErrText.classList.add('active');
            }
            if (gateModal) {
              gateModal.classList.remove('shake');
              void gateModal.offsetWidth;
              gateModal.classList.add('shake');
            }
            return;
          }
        }

        // 닉네임 중복확인 미수행 체크
        const nickVal = nicknameInput ? nicknameInput.value.trim() : '';
        if (!isNickChecked || checkedNickValue !== nickVal) {
          const check = await AuthService.checkNicknameAvailability(nickVal);
          if (!check.available) {
            if (signupErrText) {
              signupErrText.textContent = check.error;
              signupErrText.classList.add('active');
            }
            if (gateModal) {
              gateModal.classList.remove('shake');
              void gateModal.offsetWidth;
              gateModal.classList.add('shake');
            }
            return;
          }
        }

        // 비밀번호 8자 이상 검증
        if (!pwVal || pwVal.length < 8) {
          if (signupErrText) {
            signupErrText.textContent = '패스워드는 8자 이상이어야 합니다.';
            signupErrText.classList.add('active');
          }
          return;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = '회원가입 처리 중...';
        }

        try {
          const result = await AuthService.register({
            id: idVal,
            password: pwVal,
            cell: cellInput ? cellInput.value.trim() : '',
            name: nameInput ? nameInput.value.trim() : '',
            nickname: nicknameInput ? nicknameInput.value.trim() : '',
            signupCode: codeInput ? codeInput.value.trim() : ''
          });

          if (result.success) {
            if (signupErrText) signupErrText.classList.remove('active');
            gateOverlay.style.display = 'none';

            // 신규 가입 시 초기 통독 상태 즉시 Supabase 클라우드에 생성/동기화
            try {
              await StorageService.saveToCloud();
            } catch (saveErr) {
              console.warn('신규 가입 초기 상태 저장 경고:', saveErr);
            }

            this.renderAll();
            this.syncPushSubscriptionIfGranted();
            const callName = AuthService.getUserCallName(result.user);
            const now = new Date();
            const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            const isTodayNewUser = (todayStr >= '2026-11-15' && todayStr <= '2026-11-22');
            if (isTodayNewUser) {
              this.showToast(`🎉 환영합니다, ${callName}! 신규 가입 이벤트로 10 달란트🪙가 지급되었습니다!`);
            } else {
              this.showToast(`환영합니다, ${callName}! 가입이 완료되었습니다.`);
            }
            // 신규 가입 첫 접속 3페이지 온보딩 안내 모달 표시
            this.openOnboardingModal(isTodayNewUser);
          } else {
            if (signupErrText) {
              signupErrText.textContent = result.error;
              signupErrText.classList.add('active');
            }
            if (gateModal) {
              gateModal.classList.remove('shake');
              void gateModal.offsetWidth;
              gateModal.classList.add('shake');
            }
          }
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = '회원가입 완료';
          }
        }
      });
    }
  },

  // ==================== 이벤트 바인딩 ====================
  bindEvents() {
    // Supabase 데이터 동기화 완료 이벤트 수신 시 화면 실시간 리렌더링
    window.addEventListener('charles-cloud-synced', () => {
      this.renderHome();
      this.renderBibleList();
      this.renderStats();
      this.renderSocial();
      this.renderProfile();
      this.renderHomeTalents();

      // 모달/창이 열려있는 경우 실시간 상태 반영
      const questModal = document.getElementById('quest-modal-overlay');
      if (questModal && questModal.style.display !== 'none') {
        this.renderQuestsModal();
      }
      const shopView = document.getElementById('talent-shop-view');
      if (shopView && shopView.classList.contains('active')) {
        this.renderTalentShop(this.currentShopTab || 'store');
      }
    });

    // 하단 탭 버튼 클릭 (touchstart/pointerdown으로 300ms 터치 딜레이 제거)
    const handleTabClick = (btn) => {
      const tab = btn.dataset.tab;
      this.closeReader();
      this.closeTalentShop();
      this.switchTab(tab);
    };

    document.querySelectorAll('.nav-tab-btn').forEach(btn => {
      btn.addEventListener('pointerdown', (e) => {
        // 모바일/터치 환경에서 터치 시작 즉시 반응
        if (e.pointerType === 'touch' || e.pointerType === 'mouse') {
          handleTabClick(btn);
        }
      });
      btn.addEventListener('click', (e) => {
        e.preventDefault();
      });
    });

    // 상단 오른쪽 메시지 (친구추가 및 알림) 모달 열기/닫기
    const msgBtn = document.getElementById('btn-open-messages');
    const msgOverlay = document.getElementById('message-modal-overlay');
    const msgCloseBtn = document.getElementById('btn-close-messages');

    if (msgBtn && msgOverlay) {
      msgBtn.addEventListener('click', () => {
        msgOverlay.style.display = 'flex';
        this.updatePushPermButtonUI();
        this.fetchCloudAdminMessages();
        this.renderNotifications();
      });
    }

    if (msgCloseBtn && msgOverlay) {
      msgCloseBtn.addEventListener('click', () => {
        msgOverlay.style.display = 'none';
      });
    }

    if (msgOverlay) {
      msgOverlay.addEventListener('click', (e) => {
        if (e.target === msgOverlay) {
          msgOverlay.style.display = 'none';
        }
      });
    }

    // 메세지 상세 내용 전용 모달 창 이벤트 바인딩
    const msgDetailOverlay = document.getElementById('message-detail-modal-overlay');
    const btnBackToList = document.getElementById('btn-back-to-message-list');
    const btnCloseDetail = document.getElementById('btn-close-message-detail');
    const btnConfirmDetail = document.getElementById('btn-confirm-message-detail');
    const btnDeleteCurrent = document.getElementById('btn-delete-current-message');
    const btnGoReadBible = document.getElementById('btn-go-read-bible');

    if (btnBackToList) {
      btnBackToList.addEventListener('click', () => {
        this.closeMessageDetail(true);
      });
    }
    if (btnCloseDetail) {
      btnCloseDetail.addEventListener('click', () => {
        this.closeMessageDetail(false);
      });
    }
    if (btnDeleteCurrent) {
      btnDeleteCurrent.addEventListener('click', () => {
        this.deleteCurrentDetailMessage();
      });
    }
    if (btnGoReadBible) {
      btnGoReadBible.addEventListener('click', () => {
        if (this.currentDetailMessage && this.currentDetailMessage.verseGift) {
          const vg = this.currentDetailMessage.verseGift;
          this.openVerseFromCard(vg.bookId, vg.chapter, vg.verse);
        } else {
          this.goToReadBible();
        }
      });
    }
    if (msgDetailOverlay) {
      msgDetailOverlay.addEventListener('click', (e) => {
        if (e.target === msgDetailOverlay) {
          this.closeMessageDetail(false);
        }
      });
    }

    // 상단 인앱 실시간 푸시 배너 이벤트 바인딩
    const inappPushClickArea = document.getElementById('inapp-push-click-area');
    const btnInappPushRead = document.getElementById('btn-inapp-push-read');
    const btnInappPushClose = document.getElementById('btn-inapp-push-close');

    if (inappPushClickArea) {
      inappPushClickArea.addEventListener('click', () => {
        if (this.latestInAppMsgId) {
          this.openMessageDetail(this.latestInAppMsgId, !!this.latestInAppMsgIsSystem);
        } else {
          const msgOverlay = document.getElementById('message-modal-overlay');
          if (msgOverlay) {
            msgOverlay.style.display = 'flex';
            this.renderNotifications();
          }
        }
        this.closeInAppPushBanner();
      });
    }
    if (btnInappPushRead) {
      btnInappPushRead.addEventListener('click', (e) => {
        e.stopPropagation();
        this.goToReadBible();
      });
    }
    if (btnInappPushClose) {
      btnInappPushClose.addEventListener('click', (e) => {
        e.stopPropagation();
        this.closeInAppPushBanner();
      });
    }

    // 찰스 육성 가이드 모달 열기/닫기
    const charlesHelpBtn = document.getElementById('btn-charles-help');
    const charlesHelpModal = document.getElementById('charles-help-modal');
    const closeCharlesHelpBtn = document.getElementById('btn-close-charles-help');

    if (charlesHelpBtn && charlesHelpModal) {
      charlesHelpBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.renderCharlesEvolutionPreview();
        charlesHelpModal.style.display = 'flex';
      });
    }
    if (closeCharlesHelpBtn && charlesHelpModal) {
      closeCharlesHelpBtn.addEventListener('click', () => {
        charlesHelpModal.style.display = 'none';
      });
    }
    if (charlesHelpModal) {
      charlesHelpModal.addEventListener('click', (e) => {
        if (e.target === charlesHelpModal) {
          charlesHelpModal.style.display = 'none';
        }
      });
    }

    // 환경설정 모달 (내 정보 좌측 상단 톱니바퀴 버튼) 열기/닫기
    const openSettingsBtn = document.getElementById('btn-open-settings');
    const settingsModal = document.getElementById('settings-modal-overlay');
    const closeSettingsBtn = document.getElementById('btn-close-settings');

    if (openSettingsBtn && settingsModal) {
      openSettingsBtn.addEventListener('click', () => {
        this.renderSettings();
        settingsModal.style.display = 'flex';
      });
    }
    if (closeSettingsBtn && settingsModal) {
      closeSettingsBtn.addEventListener('click', () => {
        settingsModal.style.display = 'none';
      });
    }
    if (settingsModal) {
      settingsModal.addEventListener('click', (e) => {
        if (e.target === settingsModal) {
          settingsModal.style.display = 'none';
        }
      });
    }

    // 친구 상세 정보 모달 닫기
    const friendModal = document.getElementById('friend-detail-modal');
    const closeFriendModalBtn = document.getElementById('btn-close-friend-modal');
    const btnFriendModalCheer = document.getElementById('btn-friend-modal-cheer');

    if (closeFriendModalBtn && friendModal) {
      closeFriendModalBtn.addEventListener('click', () => {
        friendModal.style.display = 'none';
      });
    }
    if (btnFriendModalCheer) {
      btnFriendModalCheer.addEventListener('click', (e) => {
        if (this.currentFriendDetailId) {
          this.sendCheer(this.currentFriendDetailId, this.currentFriendDetailName, e);
        }
      });
    }
    if (friendModal) {
      friendModal.addEventListener('click', (e) => {
        if (e.target === friendModal) {
          friendModal.style.display = 'none';
        }
      });
    }

    // 말씀 발자국 안내 팝업 모달 닫기
    const footprintModal = document.getElementById('footprint-modal-overlay');
    const closeFootprintBtn = document.getElementById('btn-close-footprint-modal');
    const confirmFootprintBtn = document.getElementById('btn-confirm-footprint-modal');
    if (closeFootprintBtn) {
      closeFootprintBtn.addEventListener('click', () => {
        this.closeWordFootprint();
      });
    }
    if (confirmFootprintBtn) {
      confirmFootprintBtn.addEventListener('click', () => {
        this.closeWordFootprint();
      });
    }
    if (footprintModal) {
      footprintModal.addEventListener('click', (e) => {
        if (e.target === footprintModal) {
          this.closeWordFootprint();
        }
      });
    }

    // ==================== 말씀 퀘스트 & 업적 모달 열기/닫기 ====================
    const btnHomeQuests = document.getElementById('btn-home-quests');
    const questModal = document.getElementById('quest-modal-overlay');
    const closeQuestBtn = document.getElementById('btn-close-quest-modal');

    if (btnHomeQuests) {
      btnHomeQuests.addEventListener('click', () => {
        this.openQuestsModal();
      });
    }
    if (closeQuestBtn && questModal) {
      closeQuestBtn.addEventListener('click', () => {
        this.closeQuestsModal();
      });
    }
    if (questModal) {
      questModal.addEventListener('click', (e) => {
        if (e.target === questModal) {
          this.closeQuestsModal();
        }
      });
    }

    // ==================== 찬양집회 스페셜 설문 이벤트 화면 이동 (느낌표 버튼) ====================
    const btnHomePraiseEvent = document.getElementById('btn-home-praise-event');
    if (btnHomePraiseEvent) {
      btnHomePraiseEvent.addEventListener('click', () => {
        window.location.href = 'praise-event.html';
      });
    }

    // ==================== 달란트 상점 & 옷장 전용 화면 열기/닫기 ====================
    const btnHomeTalents = document.getElementById('btn-home-talents');
    const btnBackFromShop = document.getElementById('btn-back-from-shop');

    if (btnHomeTalents) {
      btnHomeTalents.addEventListener('click', () => {
        this.openTalentShop('store');
      });
    }
    if (btnBackFromShop) {
      btnBackFromShop.addEventListener('click', () => {
        this.closeTalentShop();
      });
    }

    const tabStore = document.getElementById('shop-tab-store');
    const tabCloset = document.getElementById('shop-tab-closet');
    if (tabStore) {
      tabStore.addEventListener('click', () => {
        this.renderTalentShop('store');
      });
    }
    if (tabCloset) {
      tabCloset.addEventListener('click', () => {
        this.renderTalentShop('closet');
      });
    }

    // ==================== 신약 완독 대형 축하 모달 닫기 ====================
    const ntModal = document.getElementById('nt-grand-celebration-modal');
    const closeNtBtn = document.getElementById('btn-close-nt-celebration');
    if (closeNtBtn && ntModal) {
      closeNtBtn.addEventListener('click', () => {
        ntModal.style.display = 'none';
      });
    }
    if (ntModal) {
      ntModal.addEventListener('click', (e) => {
        if (e.target === ntModal) {
          ntModal.style.display = 'none';
        }
      });
    }

    // 달력 이전달/다음달/오늘 버튼
    const calPrevBtn = document.getElementById('calendar-btn-prev');
    const calNextBtn = document.getElementById('calendar-btn-next');
    const calTodayBtn = document.getElementById('calendar-btn-today');

    if (calPrevBtn) {
      calPrevBtn.addEventListener('click', () => {
        this.changeCalendarMonth(-1);
      });
    }
    if (calNextBtn) {
      calNextBtn.addEventListener('click', () => {
        this.changeCalendarMonth(1);
      });
    }
    if (calTodayBtn) {
      calTodayBtn.addEventListener('click', () => {
        this.resetCalendarToToday();
      });
    }

    // 공동체 가입코드 복사
    const copyKeyBtn = document.getElementById('btn-copy-key');
    const myShareKeyEl = document.getElementById('my-share-key');
    AuthService.getMasterKey().then(key => {
      if (myShareKeyEl) myShareKeyEl.textContent = key;
    });
    if (copyKeyBtn) {
      copyKeyBtn.addEventListener('click', async () => {
        const key = await AuthService.getMasterKey();
        if (myShareKeyEl) myShareKeyEl.textContent = key;
        navigator.clipboard.writeText(key).then(() => {
          this.showToast(`가입코드(${key})가 복사되었습니다 📋`);
        }).catch(() => {
          this.showToast(`가입코드: ${key}`);
        });
      });
    }

    // 성경 탭: 신약/구약 필터 ('전체' 제거됨)
    document.querySelectorAll('.testament-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const test = btn.dataset.testament;
        const isOTUnlocked = StorageService.isOTUnlocked ? StorageService.isOTUnlocked() : StorageService.isNTComplete();
        if (test === 'OT' && !isOTUnlocked) {
          this.showToast('신약을 다 읽으면 구약을 읽을 수 있어요 🔒🐑');
        }
        document.querySelectorAll('.testament-tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentTestament = test;
        this.renderBibleList();
      });
    });

    // 성경 검색창 입력
    const searchInput = document.getElementById('bible-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchKeyword = e.target.value.trim().toLowerCase();
        this.renderBibleList();
      });
    }

    // 테마 셀렉트 변경
    const themeSelect = document.getElementById('theme-select');
    if (themeSelect) {
      themeSelect.addEventListener('change', (e) => {
        this.setTheme(e.target.value);
        RetroAudio.click();
      });
    }

    // 데이터 백업 버튼
    const backupBtn = document.getElementById('btn-export-backup');
    if (backupBtn) {
      backupBtn.addEventListener('click', () => {
        StorageService.exportBackup();
        this.showToast('통독 데이터 백업 파일이 다운로드되었습니다 💾');
      });
    }

    // 데이터 복원 파일 선택
    const restoreInput = document.getElementById('file-import-backup');
    if (restoreInput) {
      restoreInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const json = JSON.parse(event.target.result);
            const res = StorageService.importBackup(json);
            if (res.success) {
              this.showToast('데이터 복원이 완료되었습니다! ✨');
              setTimeout(() => window.location.reload(), 600);
            } else {
              alert('복원 실패: ' + res.error);
            }
          } catch (err) {
            alert('유효하지 않은 백업 JSON 파일입니다.');
          }
        };
        reader.readAsText(file);
      });
    }

    // 데이터 초기화 버튼
    const resetBtn = document.getElementById('btn-reset-data');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        const confirm1 = confirm('⚠️ 주의: 모든 통독 기록과 찰스의 성장이 초기화됩니다. 계속하시겠습니까?');
        if (confirm1) {
          const pass = prompt('보안을 위해 보안키 6자리를 입력하세요:');
          if (AuthService.isValidKey(pass)) {
            StorageService.resetAll();
            alert('데이터가 성공적으로 초기화되었습니다.');
            window.location.reload();
          } else {
            alert('보안키가 일치하지 않아 초기화가 취소되었습니다.');
          }
        }
      });
    }

    // 로그아웃 버튼
    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        if (confirm('로그아웃하고 로그인 화면으로 돌아가시겠습니까?')) {
          AuthService.logout();
        }
      });
    }

    // 찰스 클릭 시 인터랙션 (귀여운 소리와 점프)
    const charlesDisplay = document.getElementById('charles-display');
    if (charlesDisplay) {
      charlesDisplay.addEventListener('click', () => {
        this.triggerCharlesPoke();
      });
    }

    // ==================== 성경 리더 이벤트 바인딩 ====================
    const readerBackBtn = document.getElementById('reader-btn-back');
    if (readerBackBtn) {
      readerBackBtn.addEventListener('click', () => {
        this.closeReader();
      });
    }

    const readerPrevBtn = document.getElementById('reader-btn-prev');
    if (readerPrevBtn) {
      readerPrevBtn.addEventListener('click', () => {
        this.prevChapter();
      });
    }

    const readerNextBtn = document.getElementById('reader-btn-next');
    if (readerNextBtn) {
      readerNextBtn.addEventListener('click', () => {
        this.nextChapter(true); // 다음 장으로 넘어가면서 자동 완독
      });
    }

    const readerCompleteNextBtn = document.getElementById('reader-btn-complete-next');
    if (readerCompleteNextBtn) {
      readerCompleteNextBtn.addEventListener('click', () => {
        this.handleCompleteAndNext();
      });
    }

    const fontDownBtn = document.getElementById('reader-btn-font-down');
    if (fontDownBtn) {
      fontDownBtn.addEventListener('click', () => {
        this.adjustFontSize(-1);
      });
    }

    const fontUpBtn = document.getElementById('reader-btn-font-up');
    if (fontUpBtn) {
      fontUpBtn.addEventListener('click', () => {
        this.adjustFontSize(1);
      });
    }

    // 본문 스크롤 바닥 감지 (자동 완독 체크)
    const readerScrollBody = document.getElementById('reader-body');
    if (readerScrollBody) {
      readerScrollBody.addEventListener('scroll', () => {
        this.checkReaderScrollBottom();
      });
    }

    // ==================== 말씀 액션 플로팅 툴바 이벤트 바인딩 ====================
    const toolbar = document.getElementById('verse-action-toolbar');
    if (toolbar) {
      toolbar.querySelectorAll('.color-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const color = btn.dataset.color;
          const action = btn.dataset.action;
          if (action === 'erase') {
            this.eraseHighlight();
          } else if (color) {
            this.applyHighlightColor(color);
          }
        });
      });

      const noteBtn = document.getElementById('btn-verse-tool-note');
      if (noteBtn) {
        noteBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.selectedVerse) {
            this.openVerseNoteModal(
              this.selectedVerse.bookId,
              this.selectedVerse.chapter,
              this.selectedVerse.verse
            );
          }
        });
      }

      const sendBtn = document.getElementById('btn-verse-tool-send');
      if (sendBtn) {
        sendBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.selectedVerse) {
            const v = { ...this.selectedVerse };
            this.hideVerseToolbar();
            this.openSendVerseModal({ verse: v });
          }
        });
      }

      const copyBtn = document.getElementById('btn-verse-tool-copy');
      if (copyBtn) {
        copyBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.copySelectedVerse();
        });
      }

      const closeBtn = document.getElementById('btn-verse-tool-close');
      if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.hideVerseToolbar();
        });
      }
    }

    // 묵상 노트 모달 색상 팔레트 클릭 이벤트
    const noteModalColorWrap = document.getElementById('note-modal-color-options');
    if (noteModalColorWrap) {
      noteModalColorWrap.querySelectorAll('.color-pill').forEach(pill => {
        pill.addEventListener('click', () => {
          noteModalColorWrap.querySelectorAll('.color-pill').forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
        });
      });
    }
  },

  triggerCharlesPoke() {
    const slot = document.getElementById('charles-graphic-slot');
    if (slot) {
      slot.style.transform = 'scale(1.1)';
      setTimeout(() => { slot.style.transform = 'scale(1)'; }, 150);
    }
  },

  // ==================== 탭 전환 ====================
  switchTab(tabId) {
    if (this.activeTab === tabId) return;
    this.activeTab = tabId;
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });

    const target = document.getElementById(`tab-${tabId}`);
    if (target) {
      target.classList.add('active');
    }

    // ⚡ [탭 전환 초고속 최적화] 보이지 않는 탭까지 전체를 다시 그리지 않고, 활성화된 대상 탭만 정밀 렌더링
    switch (tabId) {
      case 'home':
        this.renderHome();
        this.renderHomeTalents();
        this.checkHomeBibleGrandPopup();
        break;
      case 'social':
        this.renderSocial();
        break;
      case 'bible':
        this.renderBibleList();
        break;
      case 'stats':
        this.renderStats();
        break;
      case 'profile':
        this.renderProfile();
        break;
      case 'settings':
        this.renderSettings();
        break;
      default:
        this.renderHome();
        break;
    }
  },

  // ==================== 테마 관리 ====================
  applySavedTheme() {
    const saved = localStorage.getItem('charles_theme') || 'classic';
    this.setTheme(saved);
    const select = document.getElementById('theme-select');
    if (select) select.value = saved;
  },

  setTheme(themeName) {
    localStorage.setItem('charles_theme', themeName);
    if (themeName === 'classic') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', themeName);
    }
  },

  // ==================== 전체 렌더링 ====================
  renderAll() {
    this.renderHome();
    this.renderSocial();
    this.renderBibleList();
    this.renderStats();
    this.renderProfile();
    this.renderSettings();
    this.updateBibleNotesSummary();
  },

  // ==================== 홈 화면 렌더링 (화면 중앙 대형 찰스 & Charles is____ & 오늘 말씀 게이지) ====================
  renderHome() {
    const stageNum = StorageService.getCharlesStage();
    const equipped = (typeof TalentService !== 'undefined') ? TalentService.getEquipped() : {};
    const visual = getCharlesVisual(stageNum, 10, equipped);

    // 1) 찰스 위: 오늘 읽은 말씀 게이지 (최대 5장)
    const todayRead = StorageService.getTodayReadCount();
    const gaugeCountEl = document.getElementById('today-gauge-count');
    if (gaugeCountEl) {
      if (todayRead >= 5) {
        gaugeCountEl.textContent = `${todayRead} / 5장 (완독! 👑)`;
      } else {
        gaugeCountEl.textContent = `${todayRead} / 5장`;
      }
    }

    const slots = document.querySelectorAll('.gauge-slot');
    slots.forEach((slot, idx) => {
      const slotNum = idx + 1;
      if (todayRead >= slotNum) {
        slot.classList.add('filled');
      } else {
        slot.classList.remove('filled');
      }
      slot.classList.remove('gold');
    });

    // 2) 화면 중앙 대형 찰스 SVG 그래픽
    const visualBox = document.getElementById('charles-graphic-slot');
    if (visualBox) {
      visualBox.innerHTML = visual.svg;
    }

    // 3) 찰스 상태 제목 "Charles is ____"
    const statusTextEl = document.getElementById('charles-status-text');
    if (statusTextEl) {
      statusTextEl.textContent = visual.info.title;
    }

    // 4) 달란트 잔액 & 퀘스트 레드닷 알림 버튼 렌더링
    this.renderHomeTalents();

    // 5) 성장 가이드 프리뷰 미리 렌더링
    this.renderCharlesEvolutionPreview();
  },

  // ==================== 찰스 5단계 진화 프리뷰 렌더링 ====================
  renderCharlesEvolutionPreview() {
    for (let stage = 1; stage <= 5; stage++) {
      const slot = document.getElementById(`evolution-slot-${stage}`);
      if (slot && !slot.hasChildNodes()) {
        const visual = getCharlesVisual(stage);
        slot.innerHTML = visual.svg;
      }
    }
  },

  // ==================== 8. 달란트(Talent) & 퀘스트 & 커스터마이징 매니저 ====================
  currentShopTab: 'store',
  shopPreviewEquipped: null,

  // 달란트 픽셀 코인 HTML 생성 헬퍼
  getTalentCoinIcon(size = 'sm') {
    const sizeClass = size === 'lg' ? 'coin-lg' : (size === 'sm' ? 'coin-sm' : '');
    return `<span class="talent-coin-icon ${sizeClass}"><span class="pixel-wooden-fence"></span></span>`;
  },

  renderHomeTalents() {
    if (typeof TalentService === 'undefined') return;

    // 1) 달란트 잔액 표시
    const balance = TalentService.getTalents();
    const talentCountEl = document.getElementById('home-talent-count');
    if (talentCountEl) {
      talentCountEl.textContent = balance.toLocaleString();
    }

    // 2) 미수령 퀘스트 여부에 따른 레드닷 알림 뱃지
    const hasUnclaimed = TalentService.hasUnclaimedQuests();
    const dotEl = document.getElementById('quest-notify-dot');
    if (dotEl) {
      dotEl.style.display = hasUnclaimed ? 'block' : 'none';
    }
  },

  openQuestsModal() {
    const modal = document.getElementById('quest-modal-overlay');
    if (!modal) return;
    this.renderQuestsModal();
    modal.style.display = 'flex';
    RetroAudio.click();

    // 원격 Supabase event_missions 및 클라우드 동기화 비동기 백그라운드 갱신
    if (typeof TalentService !== 'undefined' && TalentService.fetchEventMissions) {
      TalentService.fetchEventMissions().then(() => {
        this.renderQuestsModal();
      }).catch(() => {});
    }

    if (typeof StorageService !== 'undefined' && StorageService.syncFromCloud) {
      StorageService.syncFromCloud().then(() => {
        this.renderQuestsModal();
        this.renderHomeTalents();
      });
    }
  },

  closeQuestsModal() {
    const modal = document.getElementById('quest-modal-overlay');
    if (modal) modal.style.display = 'none';
    this.renderHomeTalents();
  },

  renderQuestsModal() {
    if (typeof TalentService === 'undefined') return;
    const container = document.getElementById('quest-list-container');
    if (!container) return;

    const quests = TalentService.getQuestsList();

    // 정렬 우선순위: 달성 완료(ready 1위) -> 진행 중(progress 2위) -> 수령 완료(claimed 맨 하단 3위)
    const statusPriority = { ready: 1, progress: 2, claimed: 3 };
    const sortList = (arr) => [...arr].sort((a, b) => (statusPriority[a.status] || 2) - (statusPriority[b.status] || 2));

    // 그룹화 및 완료 우선 정렬
    const eventQuests = sortList(quests.filter(q => q.type === 'event'));
    const dailyQuests = sortList(quests.filter(q => q.type === 'daily'));
    const weeklyQuests = sortList(quests.filter(q => q.type === 'weekly'));
    const achieveQuests = sortList(quests.filter(q => q.type === 'achievement'));

    const renderQuestCard = (q) => {
      let cardTitle = q.title;
      if (q.id === 'event_autumn_night' || (cardTitle && (cardTitle.includes('고된') || cardTitle.includes('하룰')))) {
        cardTitle = '고된 하루를 보내고~';
      }

      const percent = Math.min(100, Math.max(0, Math.round((q.current / q.target) * 100)));
      const isGold = q.type === 'achievement';
      const isEvent = q.type === 'event';
      const fillClass = q.status === 'ready' 
        ? (isEvent ? 'event-fill' : (isGold ? 'gold' : 'ready')) 
        : (isEvent ? 'event-bar' : '');

      let btnHtml = '';
      if (q.status === 'claimed') {
        btnHtml = `<button class="btn-quest-action claimed" disabled type="button">수령 완료 ✓</button>`;
      } else if (q.status === 'ready') {
        const readyClass = isEvent ? 'ready event-ready' : 'ready';
        if (q.rewardBadgeType === 'bible_trophy') {
          btnHtml = `<button class="btn-quest-action ${readyClass}" type="button" onclick="App.claimQuestReward('${q.id}')">🏆 트로피 받기</button>`;
        } else if (q.rewardBadgeType) {
          btnHtml = `<button class="btn-quest-action ${readyClass}" type="button" onclick="App.claimQuestReward('${q.id}')">${q.reward > 0 ? '달란트 & 뱃지 받기' : '🎖️ 뱃지 받기'}</button>`;
        } else {
          btnHtml = `<button class="btn-quest-action ${readyClass}" type="button" onclick="App.claimQuestReward('${q.id}')">달란트 받기 ${this.getTalentCoinIcon('sm')}</button>`;
        }
      } else {
        btnHtml = `<button class="btn-quest-action progress" disabled type="button">${q.current}/${q.target} ${q.unit}</button>`;
      }

      let rewardHtml = `<span style="font-weight: 800; color: #D68910; display: inline-flex; align-items: center; gap: 4px;">+${q.reward} ${this.getTalentCoinIcon('sm')}</span>`;
      if (q.rewardBadgeType) {
        const badgeMini = q.rewardBadgeType === 'bible_trophy' ? '🏆' : (q.rewardBadgeType === 'nt_badge' ? '📕' : '📘');
        if (q.reward > 0) {
          rewardHtml = `<span style="font-weight: 800; color: #D68910; display: inline-flex; align-items: center; gap: 4px;">+${q.reward} ${this.getTalentCoinIcon('sm')} + ${badgeMini} ${q.rewardLabel}</span>`;
        } else {
          rewardHtml = `<span style="font-weight: 800; color: #b45309; display: inline-flex; align-items: center; gap: 3px;">${badgeMini} ${q.rewardLabel}</span>`;
        }
      }

      const cardExtraClass = isEvent ? 'event-card' : '';

      return `
        <div class="quest-card ${cardExtraClass} ${q.status}">
          <div class="quest-card-icon">${q.icon}</div>
          <div class="quest-card-content">
            <div class="quest-card-title">${cardTitle}</div>
            <div class="quest-card-desc">${q.desc}</div>
            <div class="quest-progress-bar-wrap">
              <div class="quest-progress-bar-fill ${fillClass}" style="width: ${percent}%;"></div>
            </div>
            <div class="quest-card-status-text">
              <span>진행도: ${q.current}/${q.target} ${q.unit} (${percent}%)</span>
              ${rewardHtml}
            </div>
          </div>
          ${btnHtml}
        </div>
      `;
    };

    let html = '';

    // 1. 가을 특별 이벤트 미션 섹션 (최상단 화려한 가을 배너 & 살랑살랑 날아다니는 단풍잎)
    if (eventQuests.length > 0) {
      const firstEvent = eventQuests[0];
      const categoryTitle = firstEvent.category || '[가을,,,단풍,,,그리고 성경통독,,,]';
      const subtitle = firstEvent.subtitle || '가을은 독서의 계절이 아니라 성경통독의 계절~';

      html += `
        <div class="quest-event-banner">
          <div class="maple-leaves-floating-wrap" aria-hidden="true">
            <span class="floating-maple-leaf leaf-1">🍁</span>
            <span class="floating-maple-leaf leaf-2">🍂</span>
            <span class="floating-maple-leaf leaf-3">🍁</span>
            <span class="floating-maple-leaf leaf-4">🍂</span>
            <span class="floating-maple-leaf leaf-5">🍁</span>
          </div>
          <div class="quest-event-badge">🍁 특별 이벤트 미션 (10.08 ~ 11.15)</div>
          <div class="quest-event-title">${categoryTitle}</div>
          <div class="quest-event-subtitle">${subtitle}</div>
        </div>
        <div class="quest-list event-quest-list" style="margin-bottom: 14px;">
          ${eventQuests.map(renderQuestCard).join('')}
        </div>
      `;
    }

    if (dailyQuests.length > 0) {
      html += `
        <div class="quest-category-header">
          <span>☀️</span> 일일 퀘스트 (매일 자정 갱신)
        </div>
        <div class="quest-list">
          ${dailyQuests.map(renderQuestCard).join('')}
        </div>
      `;
    }

    if (weeklyQuests.length > 0) {
      html += `
        <div class="quest-category-header">
          <span>🔥</span> 주간 퀘스트 (연속 통독 도전)
        </div>
        <div class="quest-list">
          ${weeklyQuests.map(renderQuestCard).join('')}
        </div>
      `;
    }

    if (achieveQuests.length > 0) {
      html += `
        <div class="quest-category-header">
          <span>👑</span> 영광의 업적 (평생 완독 대업)
        </div>
        <div class="quest-list">
          ${achieveQuests.map(renderQuestCard).join('')}
        </div>
      `;
    }

    container.innerHTML = html;
  },

  claimQuestReward(questId) {
    if (typeof TalentService === 'undefined') return;
    const res = TalentService.claimQuest(questId);
    if (!res.success) {
      this.showToast(res.error || '퀘스트를 수령할 수 없습니다.');
      return;
    }

    // 신약 완독 대업적 수령 시 특수 대형 축하 모달 오픈
    if (res.isNtComplete) {
      this.openGrandCelebrationModal(res);
      RetroAudio.success();
    } else if (res.awardedItems && res.awardedItems.length > 0) {
      // 기간한정 이벤트 아이템 획득 시 전용 축하 팝업 모달 오픈
      const eventModal = document.getElementById('limited-event-reward-modal');
      if (eventModal) {
        eventModal.style.display = 'flex';
      } else {
        this.showToast(`🎁 축하합니다! 기간한정 이벤트 아이템을 획득하셨습니다!`);
      }
      RetroAudio.success();
    } else {
      this.showToast(`🎉 [${res.quest.title}] 완료! +${res.reward} 달란트 수령!`);
      RetroAudio.click();
    }

    this.renderQuestsModal();
    this.renderHomeTalents();
    this.renderHome();
    this.renderProfileStats();
  },

  openTalentShop(tab = 'store') {
    const shopView = document.getElementById('talent-shop-view');
    if (!shopView) return;
    this.currentShopTab = tab;
    this.shopPreviewEquipped = { ...(typeof TalentService !== 'undefined' ? TalentService.getEquipped() : {}) };
    this.renderTalentShop(tab);
    shopView.classList.add('active');
    RetroAudio.click();

    // 기기 간 달란트 잔액 및 인벤토리 동기화를 위해 백그라운드 클라우드 갱신
    if (typeof StorageService !== 'undefined' && StorageService.syncFromCloud) {
      StorageService.syncFromCloud().then(() => {
        this.renderTalentShop(this.currentShopTab || 'store');
        this.renderHomeTalents();
      });
    }
  },

  closeTalentShop() {
    const shopView = document.getElementById('talent-shop-view');
    if (shopView) shopView.classList.remove('active');
    this.shopPreviewEquipped = null;
    this.renderHome();
  },

  renderTalentShop(tab = 'store') {
    if (typeof TalentService === 'undefined') return;
    this.currentShopTab = tab;

    // 1) 탭 버튼 상태 업데이트
    const tabStore = document.getElementById('shop-tab-store');
    const tabCloset = document.getElementById('shop-tab-closet');
    if (tabStore) {
      tabStore.classList.toggle('active', tab === 'store');
    }
    if (tabCloset) {
      tabCloset.classList.toggle('active', tab === 'closet');
    }

    // 2) 잔액 업데이트
    const balance = TalentService.getTalents();
    const balanceEl = document.getElementById('shop-balance-count');
    if (balanceEl) {
      balanceEl.innerHTML = `${this.getTalentCoinIcon('sm')} ${balance.toLocaleString()}`;
    }
    const headerBalanceEl = document.getElementById('shop-header-balance-count');
    if (headerBalanceEl) {
      headerBalanceEl.textContent = balance.toLocaleString();
    }

    // 3) 피팅룸 찰스 아바타 렌더링
    if (!this.shopPreviewEquipped) {
      this.shopPreviewEquipped = { ...(TalentService.getEquipped() || {}) };
    }
    const stage = StorageService.getCharlesStage();
    const previewVisual = getCharlesVisual(stage, 6, this.shopPreviewEquipped);
    const previewSlot = document.getElementById('shop-preview-avatar');
    if (previewSlot) {
      previewSlot.innerHTML = previewVisual.svg;
    }

    // 피팅룸 안내 뱃지 / 상태 표시 (착용 미리보기 중인지 안내)
    const previewTag = document.getElementById('shop-preview-tag');
    if (previewTag) {
      const realEquipped = TalentService.getEquipped() || {};
      const slots = ['head', 'glasses', 'neck', 'hold', 'side', 'grass', 'back', 'banner'];
      const isCustomPreview = slots.some(slot => (this.shopPreviewEquipped[slot] || null) !== (realEquipped[slot] || null));
      if (isCustomPreview) {
        previewTag.innerHTML = `<span>✨ 착용 미리보기 중</span> <button type="button" class="btn-preview-reset" onclick="App.resetShopPreview()">원래대로 ↺</button>`;
        previewTag.classList.add('active');
      } else {
        previewTag.innerHTML = `<span>피팅룸</span>`;
        previewTag.classList.remove('active');
      }
    }

    // 4) 아이템 그리드 렌더링
    const grid = document.getElementById('shop-items-grid');
    if (!grid) return;

    const allItems = Object.values(TALENT_ITEMS);

    if (tab === 'store') {
      // 상점: 배너 및 특별 이벤트 아이템 제외하고 일반/한정 아이템만 노출
      const storeItems = allItems.filter(item => item.inShop !== false && item.slot !== 'banner' && !String(item.id).startsWith('banner_'));
      grid.innerHTML = storeItems.map(item => {
        const isOwned = TalentService.hasItem(item.id);
        const isTryingOn = this.shopPreviewEquipped && this.shopPreviewEquipped[item.slot] === item.id;

        const tryBtnText = isTryingOn ? '해제하기' : '착용해보기';
        const tryBtnClass = isTryingOn ? 'shop-item-btn try-on active' : 'shop-item-btn try-on';

        let buyOrOwnedBtn = '';
        if (isOwned) {
          buyOrOwnedBtn = `<button class="shop-item-btn equipped" type="button" disabled>보유중 ✓</button>`;
        } else {
          buyOrOwnedBtn = `<button class="shop-item-btn buy" type="button" onclick="App.buyTalentItem('${item.id}')">구매 (${item.price} ${this.getTalentCoinIcon('sm')})</button>`;
        }

        const iconContent = (typeof getAccessoryIconSvg === 'function' ? getAccessoryIconSvg(item.id) : null) || item.icon;
        const categoryLabel = item.category || '몸통';

        return `
          <div class="shop-item-card">
            <div class="shop-item-icon">${iconContent}</div>
            <div class="shop-item-category-tag" data-cat="${categoryLabel}">${categoryLabel}</div>
            <div class="shop-item-name">${item.name}</div>
            <div class="shop-item-desc">${item.desc}</div>
            <div class="shop-item-actions">
              <button class="${tryBtnClass}" type="button" onclick="App.togglePreviewTalentItem('${item.id}')">${tryBtnText}</button>
              ${buyOrOwnedBtn}
            </div>
          </div>
        `;
      }).join('');
    } else {
      // 내 옷장: 보유한 모든 일반 아이템 및 찬양 배너 노출
      const ownedItems = allItems.filter(item => TalentService.hasItem(item.id));

      if (ownedItems.length === 0) {
        grid.innerHTML = `
          <div style="grid-column: span 2; text-align: center; padding: 28px 10px; color: var(--text-muted); font-size: 12px; line-height: 1.6;">
            아직 보유한 아이템이 없습니다.<br>
            상점에서 귀여운 아이템을 입양해 보세요! 🛍️✨
          </div>
        `;
        return;
      }

      grid.innerHTML = ownedItems.map(item => {
        const isEquipped = TalentService.isEquipped(item.id);

        let btnHtml = '';
        if (isEquipped) {
          btnHtml = `<button class="shop-item-btn equipped" type="button" onclick="App.toggleEquipTalentItem('${item.id}')">착용중 (해제)</button>`;
        } else {
          btnHtml = `<button class="shop-item-btn equip" type="button" onclick="App.toggleEquipTalentItem('${item.id}')">착용하기 ✨</button>`;
        }

        const iconContent = (typeof getAccessoryIconSvg === 'function' ? getAccessoryIconSvg(item.id) : null) || item.icon;
        const categoryLabel = item.category || '몸통';

        return `
          <div class="shop-item-card">
            <div class="shop-item-icon">${iconContent}</div>
            <div class="shop-item-category-tag" data-cat="${categoryLabel}">${categoryLabel}</div>
            <div class="shop-item-name">${item.name}</div>
            <div class="shop-item-desc">${item.desc}</div>
            <div class="shop-item-actions">
              ${btnHtml}
            </div>
          </div>
        `;
      }).join('');
    }
  },

  togglePreviewTalentItem(itemId) {
    if (typeof TalentService === 'undefined') return;
    const item = TALENT_ITEMS[itemId];
    if (!item) return;

    if (!this.shopPreviewEquipped) {
      this.shopPreviewEquipped = { ...(TalentService.getEquipped() || {}) };
    }

    const isTryingOn = this.shopPreviewEquipped[item.slot] === itemId ||
      (item.slot === 'banner' && this.shopPreviewEquipped.banner === itemId) ||
      (item.slot === 'glasses' && (this.shopPreviewEquipped.glasses === itemId || this.shopPreviewEquipped.head === itemId));

    if (isTryingOn) {
      this.shopPreviewEquipped[item.slot] = null;
      if (item.slot === 'glasses') {
        this.shopPreviewEquipped.glasses = null;
        if (this.shopPreviewEquipped.head === itemId) this.shopPreviewEquipped.head = null;
      }
      if (item.slot === 'banner') {
        this.shopPreviewEquipped.banner = null;
        if (this.shopPreviewEquipped.hold === itemId) this.shopPreviewEquipped.hold = null;
      }
      this.showToast(`${item.name} 착용을 해제했습니다.`);
    } else {
      this.shopPreviewEquipped[item.slot] = itemId;
      if (item.slot === 'glasses' && this.shopPreviewEquipped.head === itemId) this.shopPreviewEquipped.head = null;
      this.showToast(`✨ ${item.name} 착용 미리보기!`);
    }

    if (typeof RetroAudio !== 'undefined') RetroAudio.click();

    // 찰스 바운스 애니메이션 트리거
    const previewSlot = document.getElementById('shop-preview-avatar');
    if (previewSlot) {
      previewSlot.classList.remove('charles-preview-bounce');
      void previewSlot.offsetWidth;
      previewSlot.classList.add('charles-preview-bounce');
    }

    this.renderTalentShop(this.currentShopTab || 'store');
  },

  resetShopPreview() {
    if (typeof TalentService === 'undefined') return;
    this.shopPreviewEquipped = { ...(TalentService.getEquipped() || {}) };
    this.showToast('원래 착용 모습으로 되돌렸습니다.');
    if (typeof RetroAudio !== 'undefined') RetroAudio.click();
    this.renderTalentShop(this.currentShopTab || 'store');
  },

  buyTalentItem(itemId) {
    if (typeof TalentService === 'undefined') return;
    const item = TALENT_ITEMS[itemId];
    if (!item || item.inShop === false || item.slot === 'banner' || String(itemId).startsWith('banner_')) {
      this.showToast('⚠️ 상점에서 구매할 수 없는 특별 아이템입니다.');
      return;
    }
    const res = TalentService.buyItem(itemId);
    if (!res.success) {
      this.showToast(res.error || '구매할 수 없습니다.');
      if (typeof RetroAudio !== 'undefined') RetroAudio.error();
      return;
    }

    if (typeof RetroAudio !== 'undefined') RetroAudio.success();
    this.showToast(`🎉 '${res.item.name}' 구매 및 착용 완료!`);
    if (!this.shopPreviewEquipped) {
      this.shopPreviewEquipped = {};
    }
    this.shopPreviewEquipped[res.item.slot] = res.item.id;
    this.renderTalentShop(this.currentShopTab || 'store');
    this.renderHome();
  },

  toggleEquipTalentItem(itemId) {
    if (typeof TalentService === 'undefined') return;
    const item = TALENT_ITEMS[itemId];
    if (!item) return;

    if (TalentService.isEquipped(itemId)) {
      if (typeof TalentService.unequipItem === 'function') {
        TalentService.unequipItem(itemId);
      } else {
        TalentService.unequipSlot(item.slot);
      }
      this.showToast(`${item.name} 착용을 해제했습니다.`);
    } else {
      TalentService.equipItem(itemId);
      this.showToast(`✨ ${item.name}을(를) 착용했습니다!`);
    }

    this.shopPreviewEquipped = { ...(TalentService.getEquipped() || {}) };
    if (typeof RetroAudio !== 'undefined') RetroAudio.click();
    this.renderTalentShop(this.currentShopTab || 'closet');
    this.renderHome();
  },

  // ==================== 서원경 청년부 양떼목장 2D 플랫폼 화면 렌더링 ====================
  pastureFriends: [],
  pastureSearchQuery: '',

  // 양떼목장 친구 고유 악세사리 결정 (사용자 ID 기반 일관성 유지)
  getFriendAccessory(user, isMe, stage) {
    if (isMe) {
      return { type: 'crown', icon: '👑', name: '나의 찰스' };
    }
    if (stage === 5) {
      return { type: 'angel', icon: '😇', name: '영광의 천사' };
    }
    const ACCESSORY_LIST = [
      { type: 'sunglasses', icon: '🕶️', name: '선글라스' },
      { type: 'bunny', icon: '🐰', name: '토끼귀' },
      { type: 'ribbon', icon: '🎀', name: '리본' },
      { type: 'flower', icon: '🌸', name: '꽃 머리핀' },
      { type: 'sprout', icon: '🌿', name: '새싹' },
      { type: 'cap', icon: '🧢', name: '볼캡' },
      { type: 'scarf', icon: '🧣', name: '목도리' }
    ];
    const str = String((user && (user.id || user.nickname || user.name)) || '');
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    const idx = Math.abs(hash) % ACCESSORY_LIST.length;
    return ACCESSORY_LIST[idx];
  },

  async renderSocial() {
    const listEl = document.getElementById('social-friends-list');
    if (!listEl) return;

    const currentUser = AuthService.getCurrentUser();
    const currentUserId = currentUser && currentUser.id ? String(currentUser.id).trim().toLowerCase() : '';

    const isUserMe = (u) => {
      if (!currentUserId || !u || !u.id) return false;
      return String(u.id).trim().toLowerCase() === currentUserId;
    };

    const buildList = (users) => {
      if (!Array.isArray(users)) users = [];

      let allMembers = [...users];
      if (currentUser && currentUser.id && !allMembers.some(u => isUserMe(u))) {
        allMembers.unshift(currentUser);
      }

      // 내 계정 최상단, 그 다음 닉네임/이름 순 정렬
      allMembers.sort((a, b) => {
        const aIsMe = isUserMe(a);
        const bIsMe = isUserMe(b);
        if (aIsMe) return -1;
        if (bIsMe) return 1;
        const nameA = a.nickname || a.name || '';
        const nameB = b.nickname || b.name || '';
        return nameA.localeCompare(nameB, 'ko');
      });

      return allMembers.map(u => {
        const isMe = isUserMe(u);
        const call = u.nickname || u.name || '청년부원';
        const cellTag = u.cell ? ` (${u.cell})` : '';
        const displayName = `${call}${cellTag}`;

        // 로컬 캐시에서 즉시 스테이지 및 통독 데이터 로드
        let stage = 1;
        let streakCount = 0;
        let todayRead = 0;

        let equipped = {};
        if (isMe) {
          stage = StorageService.getCharlesStage();
          streakCount = StorageService.getStreakInfo().count || 0;
          todayRead = StorageService.getTodayReadCount() || 0;
          equipped = (typeof TalentService !== 'undefined') ? TalentService.getEquipped() : {};
        } else {
          try {
            const s = localStorage.getItem(`charles_user_${u.id}_stage`);
            if (s) stage = parseInt(s, 10) || 1;
            const strk = localStorage.getItem(`charles_user_${u.id}_streak`);
            if (strk) streakCount = (JSON.parse(strk) || {}).count || 0;
            const dc = localStorage.getItem(`charles_user_${u.id}_daily_counts`);
            if (dc) {
              const parsed = JSON.parse(dc);
              const todayStr = StorageService.getTodayDateStr();
              if (parsed && parsed[todayStr]) todayRead = parsed[todayStr] || 0;
            }
            const eq = localStorage.getItem(`charles_user_${u.id}_equipped`);
            if (eq) {
              const parsed = JSON.parse(eq);
              if (parsed && typeof parsed === 'object') equipped = parsed;
            }
          } catch (e) {}
        }

        return {
          id: u.id || u.name,
          callName: call,
          displayName,
          cell: u.cell || '',
          isMe,
          stage,
          streakCount,
          todayRead,
          equipped
        };
      });
    };

    // 1단계: 이미 한 번 렌더링된 적이 있다면 로컬 재빌드 생략 (초고속 화면 전환)
    if (!this._pastureInitialized) {
      const localUsers = AuthService.getAllUsersLocal();
      this.pastureFriends = buildList(localUsers);
      this.applyPastureDisplay();
      this._pastureInitialized = true;
    }

    // 2단계: 최신 상태 비동기 동기화 (Supabase & 각 유저 스토리지 상태)
    // ⚡ 15초 이내에 이미 동기화했다면 중복 네트워크 쿼리 방지
    const now = Date.now();
    if (this._lastSocialFetchTime && now - this._lastSocialFetchTime < 15000) {
      return;
    }
    this._lastSocialFetchTime = now;

    AuthService.getAllUsers().then(async (remoteUsers) => {
      if (Array.isArray(remoteUsers) && remoteUsers.length > 0) {
        this.pastureFriends = buildList(remoteUsers);
      }
      
      // 비동기 통독 상태 일괄(Batch) 1회 조회로 최적화 (N+1 쿼리 방지)
      const friendIds = this.pastureFriends.filter(f => !f.isEmpty && f.id).map(f => f.id);
      const statesMap = await StorageService.getAllUsersStates(friendIds);

      this.pastureFriends.forEach(f => {
        if (f.id && statesMap[f.id]) {
          const state = statesMap[f.id];
          f.stage = state.stage || f.stage || 1;
          f.streakCount = state.streakCount !== undefined ? state.streakCount : f.streakCount;
          f.todayRead = state.todayRead !== undefined ? state.todayRead : f.todayRead;
          if (state.equipped) f.equipped = state.equipped;
        }
      });

      // 갱신된 최신 데이터로 화면 업데이트
      this.applyPastureDisplay();
    }).catch(err => {
      console.warn('양떼목장 원격 동기화 알림:', err);
    });
  },

  // ==================== 양떼목장 소그룹 & 커스텀 정렬 통합 파이프라인 ====================
  applyPastureDisplay() {
    this.renderPastureGroupChips();
    this.updatePastureGroupByCellButton();

    let list = Array.isArray(this.pastureFriends) ? [...this.pastureFriends] : [];

    // 1) 검색어 필터가 있는 경우 검색 우선
    if (this.pastureSearchQuery) {
      list = list.filter(f => {
        if (f.isEmpty) return false;
        const name = (f.callName || '').toLowerCase();
        const disp = (f.displayName || '').toLowerCase();
        const cell = (f.cell || '').toLowerCase();
        return name.includes(this.pastureSearchQuery) || disp.includes(this.pastureSearchQuery) || cell.includes(this.pastureSearchQuery);
      });
    } else {
      // 2) 소그룹 필터 적용
      list = this.filterFriendsByGroup(list, this.activePastureGroup);
    }

    // 3) 커스텀 순서 & 즐겨찾기(★) 정렬 적용
    const sorted = this.applyCustomFriendOrder(list);

    // 4) 셀별 묶어보기 모드 활성화 & 전체 탭일 때
    if (this.pastureGroupByCell && this.activePastureGroup === 'all' && !this.pastureSearchQuery) {
      this.renderPastureShelvesWithSections(sorted);
    } else {
      this.renderPastureShelves(sorted);
    }
  },

  // 상단 소그룹 칩 바 렌더러
  renderPastureGroupChips() {
    const bar = document.getElementById('pasture-group-chips-bar');
    if (!bar) return;

    const allFriends = (this.pastureFriends || []).filter(f => !f.isEmpty);
    const currentUser = (typeof AuthService !== 'undefined') ? AuthService.getCurrentUser() : null;
    const myCell = (currentUser && currentUser.cell) ? String(currentUser.cell).trim() : '';

    // 커스텀 소그룹 목록 (StorageService)
    const customGroups = (typeof StorageService !== 'undefined') ? StorageService.getCustomGroups() : [];

    let chipsHtml = '';

    // 1. [전체] 칩
    const isAll = this.activePastureGroup === 'all';
    chipsHtml += `
      <button type="button" class="pasture-group-chip ${isAll ? 'active' : ''}" onclick="App.selectPastureGroup('all')">
        <span>🌿</span>
        <span>전체 (${allFriends.length})</span>
      </button>
    `;

    // 2. [우리 셀] 칩 (전체 버튼 바로 오른쪽에는 우리셀만 표시)
    const isMyCell = this.activePastureGroup === 'my_cell';
    const myCellCount = myCell ? allFriends.filter(f => f.cell === myCell).length : 0;
    const myCellLabel = myCell ? `우리 셀 (${myCellCount})` : '우리 셀';
    chipsHtml += `
      <button type="button" class="pasture-group-chip ${isMyCell ? 'active' : ''}" onclick="App.selectPastureGroup('my_cell')">
        <span>🐑</span>
        <span>${myCellLabel}</span>
      </button>
    `;

    // 3. 바로 소그룹 만들기 버튼 칩 [➕ 소그룹]
    chipsHtml += `
      <button type="button" class="pasture-group-chip add-chip" onclick="App.openCustomGroupModal()" title="새 소그룹 만들기">
        <span>➕</span>
        <span>소그룹</span>
      </button>
    `;

    // 4. 사용자가 직접 생성한 커스텀 소그룹 칩들
    customGroups.forEach(grp => {
      const gid = `custom_${grp.id}`;
      const isActive = this.activePastureGroup === gid;
      const memberCount = allFriends.filter(f => (grp.memberIds || []).includes(f.id)).length;
      chipsHtml += `
        <button type="button" class="pasture-group-chip ${isActive ? 'active' : ''}" onclick="App.selectPastureGroup('${gid}')">
          <span>🏷️</span>
          <span>${grp.name} (${memberCount})</span>
          <span class="chip-delete-btn" onclick="App.deleteCustomGroup('${grp.id}', event)" title="소그룹 삭제">✕</span>
        </button>
      `;
    });

    bar.innerHTML = chipsHtml;
  },

  selectPastureGroup(groupId) {
    RetroAudio.click();
    if (groupId === 'my_cell') {
      const currentUser = (typeof AuthService !== 'undefined') ? AuthService.getCurrentUser() : null;
      if (!currentUser || !currentUser.cell) {
        this.showToast('💡 우측 상단 ⚙️ 설정에서 내 소속 셀을 먼저 등록해 주세요!');
        return;
      }
    }
    this.activePastureGroup = groupId;
    if (typeof StorageService !== 'undefined') {
      StorageService.setPastureActiveGroup(groupId);
    }
    this.applyPastureDisplay();
  },

  // 소그룹 필터 적용
  filterFriendsByGroup(friends, groupId) {
    if (!Array.isArray(friends)) return [];
    if (!groupId || groupId === 'all') return friends;

    const currentUser = (typeof AuthService !== 'undefined') ? AuthService.getCurrentUser() : null;
    const myCell = (currentUser && currentUser.cell) ? String(currentUser.cell).trim() : '';

    if (groupId === 'my_cell') {
      return friends.filter(f => f.isMe || (myCell && f.cell === myCell));
    }

    if (groupId.startsWith('cell_')) {
      const targetCell = groupId.replace('cell_', '');
      return friends.filter(f => f.isMe || f.cell === targetCell);
    }

    if (groupId.startsWith('custom_')) {
      const targetGid = groupId.replace('custom_', '');
      const groups = (typeof StorageService !== 'undefined') ? StorageService.getCustomGroups() : [];
      const grp = groups.find(g => g.id === targetGid);
      if (!grp) return friends;
      const memIds = grp.memberIds || [];
      return friends.filter(f => f.isMe || memIds.includes(f.id));
    }

    return friends;
  },

  // 커스텀 순서 & 즐겨찾기(★) 정렬 파이프라인
  applyCustomFriendOrder(friendsList) {
    if (!Array.isArray(friendsList)) return [];
    const customOrder = (typeof StorageService !== 'undefined') ? StorageService.getPastureCustomOrder() : [];
    const starredList = (typeof StorageService !== 'undefined') ? StorageService.getPastureStarredFriends() : [];

    const list = [...friendsList];

    list.sort((a, b) => {
      // 0순위: 내 계정 항상 최상단
      if (a.isMe) return -1;
      if (b.isMe) return 1;

      // 1순위: 즐겨찾기(★)된 친구 우선
      const aStarred = starredList.includes(String(a.id));
      const bStarred = starredList.includes(String(b.id));
      if (aStarred && !bStarred) return -1;
      if (!aStarred && bStarred) return 1;

      // 2순위: 커스텀 지정 순서
      const aIdx = customOrder.indexOf(String(a.id));
      const bIdx = customOrder.indexOf(String(b.id));
      if (aIdx >= 0 && bIdx >= 0) return aIdx - bIdx;
      if (aIdx >= 0) return -1;
      if (bIdx >= 0) return 1;

      // 3순위: 닉네임/이름 순 가나다 정렬
      const nameA = a.callName || a.nickname || a.name || '';
      const nameB = b.callName || b.nickname || b.name || '';
      return nameA.localeCompare(nameB, 'ko');
    });

    return list;
  },

  // 셀별 묶어보기 토글 스위치 제어
  togglePastureGroupByCell() {
    RetroAudio.click();
    this.pastureGroupByCell = !this.pastureGroupByCell;
    if (typeof StorageService !== 'undefined') {
      StorageService.setPastureGroupByCell(this.pastureGroupByCell);
    }
    this.updatePastureGroupByCellButton();
    this.applyPastureDisplay();
    this.showToast(this.pastureGroupByCell ? '셀별 구역 묶어보기가 켜졌습니다! 🪵' : '전체 연속 목장 뷰로 전환되었습니다! 🌿');
  },

  updatePastureGroupByCellButton() {
    const btn = document.getElementById('btn-toggle-group-by-cell');
    if (btn) {
      btn.classList.toggle('active', !!this.pastureGroupByCell);
    }
  },

  // 셀별 묶어보기 모드 시 섹션 분할 렌더러
  renderPastureShelvesWithSections(friendsList) {
    const listEl = document.getElementById('social-friends-list');
    if (!listEl) return;

    const realFriends = (friendsList || []).filter(f => !f.isEmpty);
    const countEl = document.getElementById('pasture-member-count');
    if (countEl) {
      countEl.textContent = `${realFriends.length}마리 🌿`;
    }

    // 셀별로 분할
    const cellGroups = {};
    const noCellKey = '기타 / 셀 미지정';

    realFriends.forEach(f => {
      const c = f.cell ? String(f.cell).trim() : noCellKey;
      if (!cellGroups[c]) cellGroups[c] = [];
      cellGroups[c].push(f);
    });

    const cellKeys = Object.keys(cellGroups).sort((a, b) => {
      if (a === noCellKey) return 1;
      if (b === noCellKey) return -1;
      return a.localeCompare(b, 'ko');
    });

    let overallHtml = '';

    cellKeys.forEach(cName => {
      const members = cellGroups[cName];
      const sectionHeaderHtml = `
        <div class="pasture-section-divider">
          <div class="pasture-section-title">
            <span>🪵</span>
            <span>${cName} 푸른초장</span>
          </div>
          <span class="pasture-section-count">${members.length}마리 🌿</span>
        </div>
      `;

      // 해당 셀 멤버 3인 1조 선반 생성
      const shelves = [];
      for (let i = 0; i < members.length; i += 3) {
        shelves.push(members.slice(i, i + 3));
      }
      if (shelves.length === 0) {
        shelves.push([{ isEmpty: true }, { isEmpty: true }, { isEmpty: true }]);
      } else {
        const lastShelf = shelves[shelves.length - 1];
        while (lastShelf.length < 3) {
          lastShelf.push({ isEmpty: true });
        }
      }

      const shelvesHtml = this.generateShelvesHtml(shelves);
      overallHtml += sectionHeaderHtml + shelvesHtml;
    });

    listEl.innerHTML = overallHtml;
  },

  // 3인 1조 선반(Platform Shelf) 렌더러 (기본)
  renderPastureShelves(friendsList) {
    const listEl = document.getElementById('social-friends-list');
    if (!listEl) return;

    const countEl = document.getElementById('pasture-member-count');
    if (countEl) {
      const realCount = (friendsList || []).filter(f => !f.isEmpty).length;
      countEl.textContent = `${realCount}마리 🌿`;
    }

    // 3명씩 선반 단위로 청크 분할
    const shelves = [];
    const sourceList = Array.isArray(friendsList) ? [...friendsList] : [];
    for (let i = 0; i < sourceList.length; i += 3) {
      shelves.push(sourceList.slice(i, i + 3));
    }

    if (shelves.length === 0) {
      shelves.push([{ isEmpty: true }, { isEmpty: true }, { isEmpty: true }]);
    } else {
      const lastShelf = shelves[shelves.length - 1];
      while (lastShelf.length < 3) {
        lastShelf.push({ isEmpty: true });
      }
    }

    listEl.innerHTML = this.generateShelvesHtml(shelves);
  },

  // 선반 HTML 공통 조립기 (즐겨찾기 ★ 핀 포함)
  generateShelvesHtml(shelves) {
    const starredList = (typeof StorageService !== 'undefined') ? StorageService.getPastureStarredFriends() : [];

    // ⚡ SVG 생성 캐시 맵 (동일 stage + item 조합 중복 연산 방지)
    this._charlesVisualCache = this._charlesVisualCache || {};

    return shelves.map(shelf => {
      // 1) 캐릭터 슬롯 3개
      const charSlotsHtml = shelf.map(f => {
        if (f.isEmpty) {
          return `
            <div class="pasture-char-slot empty-slot" onclick="App.shareOrInviteFriend()" title="새 친구 초대하기">
              <div class="pasture-empty-sprout">🌱</div>
            </div>
          `;
        }

        const stage = f.stage || 1;
        const eqStr = JSON.stringify(f.equipped || {});
        const cacheKey = `${stage}_${eqStr}`;
        if (!this._charlesVisualCache[cacheKey]) {
          this._charlesVisualCache[cacheKey] = getCharlesVisual(stage, 5, f.equipped || {}).svg;
        }
        const sheepSvg = this._charlesVisualCache[cacheKey];

        const isMe = f.isMe;
        const hasBanner = !!(f.equipped && (f.equipped.banner || (f.equipped.hold && String(f.equipped.hold).startsWith('banner_'))));
        const isStarred = starredList.includes(String(f.id));

        return `
          <div class="pasture-char-slot" onclick="App.openFriendDetail('${f.id}')" title="${f.displayName} 정보 보기">
            <div class="pasture-sheep-box ${hasBanner ? 'has-banner' : ''}">
              ${isStarred && !isMe ? `
                <div class="pasture-star-pin-badge" title="즐겨찾기 친구">⭐</div>
              ` : ''}
              ${isMe ? `
                <div class="pasture-me-tag-wrap">
                  <span class="pasture-me-badge">me</span>
                </div>
              ` : ''}
              <div class="pasture-sheep-svg-wrap">
                ${sheepSvg}
              </div>
            </div>
          </div>
        `;
      }).join('');

      // 2) 흙 블록 셀 3개 (친구 닉네임 표기)
      const dirtCellsHtml = shelf.map(f => {
        if (f.isEmpty) {
          return `
            <div class="pasture-dirt-cell empty" onclick="App.shareOrInviteFriend()" title="새 친구 자리">
              <span class="pasture-char-name empty">새 친구 자리</span>
            </div>
          `;
        }
        return `
          <div class="pasture-dirt-cell ${f.isMe ? 'is-me' : ''}" onclick="App.openFriendDetail('${f.id}')" title="${f.displayName} 정보 보기">
            <span class="pasture-char-name ${f.isMe ? 'is-me' : ''}">${f.callName}</span>
          </div>
        `;
      }).join('');

      // 3) 하단 반투명 알약 캡슐 버튼 3개 (오늘 n장 / 응원 2줄 분리)
      const pillsHtml = shelf.map(f => {
        if (f.isEmpty) {
          return `
            <div class="pasture-pill-cell">
              <button class="pasture-pill-btn empty-btn" onclick="event.stopPropagation(); App.shareOrInviteFriend()" title="친구 초대하기">
                <span class="pasture-pill-single">+ 초대</span>
              </button>
            </div>
          `;
        }
        if (f.isMe) {
          if (f.todayRead > 0) {
            return `
              <div class="pasture-pill-cell">
                <button class="pasture-pill-btn is-me" onclick="event.stopPropagation(); App.showToast('오늘도 말씀 안에서 승리하세요! 💪✨')">
                  <span class="pasture-pill-top">오늘 ${f.todayRead}장</span>
                  <span class="pasture-pill-sub">내 찰스 ⭐</span>
                </button>
              </div>
            `;
          } else {
            return `
              <div class="pasture-pill-cell">
                <button class="pasture-pill-btn is-me" onclick="event.stopPropagation(); App.showToast('오늘도 말씀 안에서 승리하세요! 💪✨')">
                  <span class="pasture-pill-single">내 찰스 🌿</span>
                </button>
              </div>
            `;
          }
        } else {
          if (f.todayRead > 0) {
            return `
              <div class="pasture-pill-cell">
                <button class="pasture-pill-btn" onclick="event.stopPropagation(); App.sendCheer('${f.id}', '${f.callName}', event)" title="${f.callName}님에게 응원과 풀 보내기">
                  <span class="pasture-pill-top">오늘 ${f.todayRead}장</span>
                  <span class="pasture-pill-sub">응원 🌿</span>
                </button>
              </div>
            `;
          } else {
            return `
              <div class="pasture-pill-cell">
                <button class="pasture-pill-btn" onclick="event.stopPropagation(); App.sendCheer('${f.id}', '${f.callName}', event)" title="${f.callName}님에게 응원과 풀 보내기">
                  <span class="pasture-pill-single">응원 🐑</span>
                </button>
              </div>
            `;
          }
        }
      }).join('');

      return `
        <div class="pasture-shelf">
          <!-- 상단: 3명의 캐릭터 슬롯 -->
          <div class="pasture-shelf-characters">
            ${charSlotsHtml}
          </div>

          <!-- 중간: 잔디 & 흙 블록 선반 플랫폼 -->
          <div class="pasture-platform">
            <div class="pasture-platform-grass"></div>
            <div class="pasture-platform-dirt">
              ${dirtCellsHtml}
            </div>
          </div>

          <!-- 하단: 3개의 캡슐 버튼 -->
          <div class="pasture-shelf-pills">
            ${pillsHtml}
          </div>
        </div>
      `;
    }).join('');
  },

  // 검색 토글
  togglePastureSearch() {
    const wrap = document.getElementById('pasture-search-wrap');
    if (!wrap) return;
    const isHidden = wrap.style.display === 'none';
    wrap.style.display = isHidden ? 'block' : 'none';
    RetroAudio.click();
    if (isHidden) {
      const input = document.getElementById('pasture-search-input');
      if (input) input.focus();
    } else {
      this.pastureSearchQuery = '';
      this.applyPastureDisplay();
    }
  },

  // 친구 검색 필터
  onPastureSearch(query) {
    this.pastureSearchQuery = (query || '').trim().toLowerCase();
    this.applyPastureDisplay();
  },

  filterPastureFriends(query) {
    this.pastureSearchQuery = (query || '').trim().toLowerCase();
    this.applyPastureDisplay();
  },

  // 말씀 발자국 안내 팝업 모달 오픈
  openWordFootprint() {
    RetroAudio.click();
    const modal = document.getElementById('footprint-modal-overlay');
    if (modal) {
      modal.style.display = 'flex';
    } else {
      this.showToast('말씀 발자국은 아직 준비중이에요!');
    }
  },

  closeWordFootprint() {
    RetroAudio.click();
    const modal = document.getElementById('footprint-modal-overlay');
    if (modal) {
      modal.style.display = 'none';
    }
  },

  // 하위 호환
  openEvolutionModal() {
    this.openWordFootprint();
  },

  // 친구 초대 링크 복사
  shareOrInviteFriend() {
    RetroAudio.click();
    const url = window.location.origin + window.location.pathname;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => {
        this.showToast('양떼목장 초대 링크가 복사되었어요! 💌');
      }).catch(() => {
        this.showToast('친구들에게 찰스 바이블을 알려주세요! 🌿');
      });
    } else {
      this.showToast('친구들에게 찰스 바이블을 알려주세요! 🌿');
    }
  },

  // 따뜻한 응원 보내기 및 클라우드 메시지 발송 & 파티클 인터랙션
  async sendCheer(targetIdOrName, targetNameOrEvent, eventObj) {
    let targetUserId = targetIdOrName;
    let targetUserName = targetNameOrEvent;
    let evt = eventObj;

    // 인자 유연화: sendCheer(name, event) 형태로 넘어온 경우 처리
    if (typeof targetNameOrEvent === 'object' && targetNameOrEvent !== null && !eventObj) {
      evt = targetNameOrEvent;
      targetUserName = targetIdOrName;
      targetUserId = null;
    }

    // 만약 targetUserId가 없다면 이름으로 검색
    if (!targetUserId && targetUserName) {
      const users = (typeof AuthService !== 'undefined') ? AuthService.getAllUsersLocal() : [];
      const match = users.find(u => (u.nickname === targetUserName || u.name === targetUserName));
      if (match) targetUserId = match.id;
    }

    RetroAudio.click();

    const currentUser = (typeof AuthService !== 'undefined') ? AuthService.getCurrentUser() : null;
    const senderName = (currentUser && (currentUser.nickname || currentUser.name)) || '친구';
    const senderId = currentUser ? currentUser.id : null;

    // 본인에게 보내려 할 때 센스있게 대응
    if (targetUserId && senderId && String(targetUserId).toLowerCase() === String(senderId).toLowerCase()) {
      this.showToast('나 자신에게도 매일 축복과 응원을 보내요! 🐑💖');
      return;
    }

    // 연속 전송 도배 방지 (3초 쿨다운)
    this.lastCheerTimes = this.lastCheerTimes || {};
    const key = String(targetUserId || targetUserName || 'friend');
    const now = Date.now();
    if (this.lastCheerTimes[key] && now - this.lastCheerTimes[key] < 3000) {
      this.showToast('방금 응원을 보냈어요! 잠시 후 다시 보낼 수 있어요 🌿');
      return;
    }
    this.lastCheerTimes[key] = now;

    // 사용자 요청 문구 완벽 적용: '띵동~(친구이름)님이 응원과 함께 풀을 보냈어요~!!'
    const cheerTitle = `띵동~${senderName}님이 응원과 함께 풀을 보냈어요~!!`;
    const cheerContent = `${senderName}님이 성도님의 찰스를 위한 싱싱한 풀 🌿과 따뜻한 사랑의 응원을 보냈어요!\n오늘도 주님의 말씀 안에서 힘을 얻고 승리하세요! 🐑✨`;

    // 1) 화면 인터랙션 피드백 (파티클 & 토스트)
    const displayName = targetUserName || '친구';
    this.showToast(`${displayName}님에게 양 풀과 따뜻한 응원을 보냈어요! 🌿✨`);
    if (evt && evt.clientX) {
      this.spawnCheerEffect(evt.clientX, evt.clientY);
    } else {
      this.spawnCheerEffect();
    }

    // 2) Supabase admin_messages 테이블에 임시 전달 신호 발송 (수신자가 받는 즉시 로컬로 흡수 후 DB에서 자동 삭제됨)
    if (typeof supabaseClient !== 'undefined' && supabaseClient && targetUserId) {
      try {
        const { error } = await supabaseClient
          .from('admin_messages')
          .insert([{
            target_type: 'USER',
            target_user_id: String(targetUserId),
            title: cheerTitle,
            content: cheerContent,
            sender_name: senderName
          }]);
        if (error) {
          console.warn('Supabase 응원 메시지 전송 실패 (DB 에러):', error);
        } else {
          console.log(`✉️ [응원 메시지 발송 완료] target: ${targetUserId}, sender: ${senderName}`);
        }
      } catch (err) {
        console.warn('Supabase 응원 메시지 전송 예외:', err);
      }

      // 3) 웹앱이 꺼져 있는 상대방 휴대전화 알림창도 깨우기 위한 백그라운드 Web Push 발송
      this.triggerWebPush({
        target_type: 'USER',
        target_user_id: String(targetUserId),
        title: cheerTitle,
        body: cheerContent,
        url: './index.html?openMessages=1'
      });
    }
  },

  spawnCheerEffect(x, y) {
    const emojis = ['🌿', '❤️', '🐑', '✨'];
    const posX = (x !== undefined && x > 0) ? x : window.innerWidth / 2;
    const posY = (y !== undefined && y > 0) ? y : window.innerHeight / 2;

    for (let i = 0; i < 4; i++) {
      const p = document.createElement('div');
      p.textContent = emojis[Math.floor(Math.random() * emojis.length)];
      const randX = (Math.random() - 0.5) * 60;
      const randY = 40 + Math.random() * 50;
      p.style.cssText = `
        position: fixed;
        left: ${posX + randX}px;
        top: ${posY}px;
        font-size: 22px;
        pointer-events: none;
        z-index: 9999;
        transition: transform 0.9s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.9s ease-out;
        transform: translateY(0) scale(0.6);
        opacity: 1;
      `;
      document.body.appendChild(p);
      requestAnimationFrame(() => {
        p.style.transform = `translateY(-${randY}px) scale(1.2)`;
        p.style.opacity = '0';
      });
      setTimeout(() => p.remove(), 1000);
    }
  },

  // ==================== 친구 정보 모달 오픈 ====================
  async openFriendDetail(userId) {
    const modal = document.getElementById('friend-detail-modal');
    if (!modal) return;

    // 1. 해당 유저 정보 찾기 (AuthService)
    const users = AuthService.getAllUsersLocal();
    let user = users.find(u => String(u.id).toLowerCase() === String(userId).toLowerCase());
    if (!user) {
      const cur = AuthService.getCurrentUser();
      if (cur && String(cur.id).toLowerCase() === String(userId).toLowerCase()) {
        user = cur;
      }
    }

    const callName = (user && (user.nickname || user.name)) || userId;
    const cellName = (user && user.cell) ? `${user.cell}` : '소속 셀 미지정';
    const realName = (user && user.name) ? ` · ${user.name}` : '';
    const isMe = user && String(user.id).toLowerCase() === String(StorageService.getCurrentUserId()).toLowerCase();

    this.currentFriendDetailId = userId;
    this.currentFriendDetailName = callName;

    // 친구 응원 버튼 제어
    const cheerActionBox = document.getElementById('friend-modal-action-box');
    const cheerBtn = document.getElementById('btn-friend-modal-cheer');
    if (cheerActionBox && cheerBtn) {
      if (isMe) {
        cheerActionBox.style.display = 'none';
      } else {
        cheerActionBox.style.display = 'block';
        cheerBtn.textContent = `🌿 ${callName}님에게 응원과 풀 보내기`;
      }
    }

    // 기본 텍스트 주입
    const nickEl = document.getElementById('friend-modal-nickname');
    if (nickEl) nickEl.textContent = callName;

    const subEl = document.getElementById('friend-modal-sub');
    if (subEl) subEl.textContent = `${cellName}${realName}`;

    // 즐겨찾기(★) 버튼 상태 제어
    const starBtn = document.getElementById('btn-friend-modal-star');
    if (starBtn) {
      if (isMe) {
        starBtn.style.display = 'none';
      } else {
        starBtn.style.display = 'inline-flex';
        const isStarred = (typeof StorageService !== 'undefined') && StorageService.isPastureStarred(userId);
        starBtn.classList.toggle('active', isStarred);
        const starIcon = document.getElementById('friend-modal-star-icon');
        const starText = document.getElementById('friend-modal-star-text');
        if (starIcon) starIcon.textContent = isStarred ? '⭐' : '☆';
        if (starText) starText.textContent = isStarred ? '즐겨찾기 해제' : '즐겨찾기';
      }
    }

    const streakEl = document.getElementById('friend-modal-stat-streak');
    const todayEl = document.getElementById('friend-modal-stat-today');
    if (streakEl) streakEl.textContent = '...';
    if (todayEl) todayEl.textContent = '...';

    modal.style.display = 'flex';
    RetroAudio.click();

    // 2. 통독 정보 및 양의 상태 비동기 조회
    const state = await StorageService.getUserState(userId);
    const visual = getCharlesVisual(state.stage, 6, state.equipped || {});

    // 그래픽 주입
    const graphicSlot = document.getElementById('friend-modal-graphic');
    if (graphicSlot) graphicSlot.innerHTML = visual.svg;

    const titleEl = document.getElementById('friend-modal-charles-title');
    if (titleEl) titleEl.textContent = visual.info.title;

    const stageEl = document.getElementById('friend-modal-charles-stage');
    if (stageEl) stageEl.textContent = `${state.stage}단계 찰스 🌿`;

    if (streakEl) streakEl.textContent = `${state.streakCount}일`;
    if (todayEl) todayEl.textContent = `${state.todayRead}장`;

    // 3. 친구가 모은 통독 트로피 & 뱃지 요약 표시
    const trophyBox = document.getElementById('friend-modal-trophies-box');
    if (trophyBox) {
      const friendStateInPasture = (this.pastureFriends || []).find(f => String(f.id) === String(userId));
      const trophies = (friendStateInPasture && Array.isArray(friendStateInPasture.trophies))
        ? friendStateInPasture.trophies
        : (Array.isArray(state.trophies) ? state.trophies : []);
      if (trophies.length > 0) {
        const tCount = trophies.filter(t => t.type === 'bible_trophy').length;
        const ntCount = trophies.filter(t => t.type === 'nt_badge').length;
        const otCount = trophies.filter(t => t.type === 'ot_badge').length;
        trophyBox.innerHTML = `
          <span class="trophy-pill gold">🏆 트로피 ${tCount}</span>
          <span class="trophy-pill red">📕 신약 ${ntCount}</span>
          <span class="trophy-pill blue">📘 구약 ${otCount}</span>
        `;
        trophyBox.style.display = 'flex';
      } else {
        trophyBox.style.display = 'none';
      }
    }
  },

  // 친구 상세 모달에서 즐겨찾기 토글
  toggleCurrentFriendStar() {
    RetroAudio.click();
    if (!this.currentFriendDetailId) return;
    if (typeof StorageService === 'undefined') return;

    const isStarred = StorageService.togglePastureStar(this.currentFriendDetailId);
    const starBtn = document.getElementById('btn-friend-modal-star');
    const starIcon = document.getElementById('friend-modal-star-icon');
    const starText = document.getElementById('friend-modal-star-text');

    if (starBtn) starBtn.classList.toggle('active', isStarred);
    if (starIcon) starIcon.textContent = isStarred ? '⭐' : '☆';
    if (starText) starText.textContent = isStarred ? '즐겨찾기 해제' : '즐겨찾기';

    this.applyPastureDisplay();
    this.showToast(isStarred ? `${this.currentFriendDetailName}님이 즐겨찾기(★)에 추가되었습니다!` : `${this.currentFriendDetailName}님 즐겨찾기가 해제되었습니다.`);
  },

  // ==================== 양떼목장 친구 순서 편집 모달 제어 ====================
  openPastureOrderModal() {
    RetroAudio.click();
    const modal = document.getElementById('pasture-order-modal-overlay');
    if (!modal) return;

    // 현재 목장 멤버 복제 (내 계정 제외하고 순서 편집)
    const all = (this.pastureFriends || []).filter(f => !f.isEmpty && !f.isMe);
    const customOrder = (typeof StorageService !== 'undefined') ? StorageService.getPastureCustomOrder() : [];
    const starredList = (typeof StorageService !== 'undefined') ? StorageService.getPastureStarredFriends() : [];

    // 현재 순서대로 정렬하여 복제
    all.sort((a, b) => {
      const aStarred = starredList.includes(String(a.id));
      const bStarred = starredList.includes(String(b.id));
      if (aStarred && !bStarred) return -1;
      if (!aStarred && bStarred) return 1;

      const aIdx = customOrder.indexOf(String(a.id));
      const bIdx = customOrder.indexOf(String(b.id));
      if (aIdx >= 0 && bIdx >= 0) return aIdx - bIdx;
      if (aIdx >= 0) return -1;
      if (bIdx >= 0) return 1;

      return (a.callName || '').localeCompare(b.callName || '', 'ko');
    });

    this.pastureEditingOrderList = [...all];
    this.renderPastureOrderList();
    modal.style.display = 'flex';
  },

  closePastureOrderModal() {
    RetroAudio.click();
    const modal = document.getElementById('pasture-order-modal-overlay');
    if (modal) modal.style.display = 'none';
  },

  renderPastureOrderList() {
    const listEl = document.getElementById('pasture-order-list');
    if (!listEl) return;

    const starredList = (typeof StorageService !== 'undefined') ? StorageService.getPastureStarredFriends() : [];

    if (this.pastureEditingOrderList.length === 0) {
      listEl.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 20px;">등록된 친구가 없습니다.</div>';
      return;
    }

    listEl.innerHTML = this.pastureEditingOrderList.map((f, idx) => {
      const isStarred = starredList.includes(String(f.id));
      const isFirst = idx === 0;
      const isLast = idx === this.pastureEditingOrderList.length - 1;
      const cellText = f.cell ? ` · ${f.cell}` : '';
      const readText = ` · 오늘 ${f.todayRead || 0}장`;

      return `
        <div class="pasture-order-item ${isStarred ? 'is-starred' : ''}" data-id="${f.id}">
          <div class="order-item-left">
            <span class="order-item-index">${idx + 1}</span>
            <button type="button" class="order-item-star-btn ${isStarred ? 'active' : ''}" onclick="App.toggleOrderListStar('${f.id}')" title="즐겨찾기 토글">
              ${isStarred ? '⭐' : '☆'}
            </button>
            <div class="order-item-name-wrap">
              <div class="order-item-name">${f.callName}</div>
              <div class="order-item-sub">${f.stage || 1}단계${cellText}${readText}</div>
            </div>
          </div>
          <div class="order-item-moves">
            <button type="button" class="btn-order-move" onclick="App.movePastureOrderItem(${idx}, -1)" ${isFirst ? 'disabled' : ''} title="위로 이동">▲</button>
            <button type="button" class="btn-order-move" onclick="App.movePastureOrderItem(${idx}, 1)" ${isLast ? 'disabled' : ''} title="아래로 이동">▼</button>
          </div>
        </div>
      `;
    }).join('');
  },

  movePastureOrderItem(index, direction) {
    RetroAudio.click();
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= this.pastureEditingOrderList.length) return;

    const item = this.pastureEditingOrderList.splice(index, 1)[0];
    this.pastureEditingOrderList.splice(targetIdx, 0, item);
    this.renderPastureOrderList();
  },

  toggleOrderListStar(friendId) {
    RetroAudio.click();
    if (typeof StorageService !== 'undefined') {
      StorageService.togglePastureStar(friendId);
    }
    this.renderPastureOrderList();
  },

  applyOrderPreset(presetType) {
    RetroAudio.click();
    if (!Array.isArray(this.pastureEditingOrderList)) return;

    if (presetType === 'name') {
      this.pastureEditingOrderList.sort((a, b) => (a.callName || '').localeCompare(b.callName || '', 'ko'));
      this.showToast('가나다순으로 정렬되었습니다!');
    } else if (presetType === 'today') {
      this.pastureEditingOrderList.sort((a, b) => (b.todayRead || 0) - (a.todayRead || 0));
      this.showToast('오늘 통독 장수 순으로 정렬되었습니다! 📖');
    } else if (presetType === 'streak') {
      this.pastureEditingOrderList.sort((a, b) => (b.streakCount || 0) - (a.streakCount || 0));
      this.showToast('연속 통독일(스트릭) 순으로 정렬되었습니다! ⚡');
    }
    this.renderPastureOrderList();
  },

  saveAndApplyPastureOrder() {
    RetroAudio.click();
    const newOrderIds = this.pastureEditingOrderList.map(f => String(f.id));
    if (typeof StorageService !== 'undefined') {
      StorageService.savePastureCustomOrder(newOrderIds);
    }
    this.closePastureOrderModal();
    this.applyPastureDisplay();
    this.showToast('친구 목장 순서가 성공적으로 적용되었습니다! 🐑✨');
  },

  // ==================== 나만의 커스텀 소그룹 모달 제어 ====================
  openCustomGroupModal() {
    RetroAudio.click();
    const modal = document.getElementById('custom-group-modal-overlay');
    if (!modal) return;

    const nameInput = document.getElementById('input-custom-group-name');
    if (nameInput) nameInput.value = '';

    const listEl = document.getElementById('custom-group-member-list');
    const countEl = document.getElementById('custom-group-select-count');
    if (countEl) countEl.textContent = '0명 선택';

    const friends = (this.pastureFriends || []).filter(f => !f.isEmpty && !f.isMe);
    if (listEl) {
      listEl.innerHTML = friends.map(f => `
        <label class="custom-group-member-item">
          <input type="checkbox" class="custom-group-checkbox" value="${f.id}" onchange="App.onCustomGroupCheckboxChange()">
          <span class="custom-group-member-name">${f.callName}</span>
          <span class="custom-group-member-cell">${f.cell || '셀 미지정'}</span>
        </label>
      `).join('');
    }

    modal.style.display = 'flex';
  },

  closeCustomGroupModal() {
    RetroAudio.click();
    const modal = document.getElementById('custom-group-modal-overlay');
    if (modal) modal.style.display = 'none';
  },

  onCustomGroupCheckboxChange() {
    const checkboxes = document.querySelectorAll('.custom-group-checkbox:checked');
    const countEl = document.getElementById('custom-group-select-count');
    if (countEl) countEl.textContent = `${checkboxes.length}명 선택`;
  },

  submitCreateCustomGroup() {
    RetroAudio.click();
    const nameInput = document.getElementById('input-custom-group-name');
    const name = nameInput ? nameInput.value.trim() : '';
    if (!name) {
      this.showToast('소그룹 이름을 입력해 주세요! (예: 찬양팀, 임원단)');
      if (nameInput) nameInput.focus();
      return;
    }

    const checkedBoxes = document.querySelectorAll('.custom-group-checkbox:checked');
    const memberIds = Array.from(checkedBoxes).map(cb => cb.value);

    if (memberIds.length === 0) {
      this.showToast('소그룹에 포함할 친구를 최소 1명 이상 선택해 주세요!');
      return;
    }

    if (typeof StorageService !== 'undefined') {
      const created = StorageService.saveCustomGroup({ name, memberIds });
      if (created) {
        this.activePastureGroup = `custom_${created.id}`;
        StorageService.setPastureActiveGroup(this.activePastureGroup);
      }
    }

    this.closeCustomGroupModal();
    this.applyPastureDisplay();
    this.showToast(`'${name}' 소그룹이 생성되었습니다! 🏷️✨`);
  },

  deleteCustomGroup(groupId, event) {
    if (event) event.stopPropagation();
    RetroAudio.click();
    if (!confirm('이 소그룹을 삭제하시겠습니까?')) return;

    if (typeof StorageService !== 'undefined') {
      StorageService.deleteCustomGroup(groupId);
      if (this.activePastureGroup === `custom_${groupId}`) {
        this.activePastureGroup = 'all';
        StorageService.setPastureActiveGroup('all');
      }
    }

    this.applyPastureDisplay();
    this.showToast('소그룹이 삭제되었습니다.');
  },

  renderQuickContinue() {
    const continueBtn = document.getElementById('btn-quick-continue');
    const continueText = document.getElementById('quick-continue-text');
    if (!continueBtn || !continueText) return;

    let nextBook = null;
    let nextChapter = 1;

    // 1순위: 신약(NT)부터 이어 읽기 탐색
    const ntBooks = BIBLE_BOOKS.filter(b => b.testament === 'NT');
    for (const book of ntBooks) {
      for (let c = 1; c <= book.chapters; c++) {
        if (!StorageService.isChapterRead(book.id, c)) {
          nextBook = book;
          nextChapter = c;
          break;
        }
      }
      if (nextBook) break;
    }

    // 신약 완독 또는 2독 이상 재도전 시: 구약(OT) 이어 읽기 탐색 (구약 잠금 해제)
    if (!nextBook && (StorageService.isOTUnlocked ? StorageService.isOTUnlocked() : StorageService.isNTComplete())) {
      const otBooks = BIBLE_BOOKS.filter(b => b.testament === 'OT');
      for (const book of otBooks) {
        for (let c = 1; c <= book.chapters; c++) {
          if (!StorageService.isChapterRead(book.id, c)) {
            nextBook = book;
            nextChapter = c;
            break;
          }
        }
        if (nextBook) break;
      }
    }

    if (nextBook) {
      continueText.textContent = `${nextBook.name} ${nextChapter}장 이어 읽기 ➔`;
      continueBtn.onclick = () => {
        this.openReader(nextBook.id, nextChapter);
      };
    } else {
      const stats = StorageService.getStats();
      if (stats.totalRead >= stats.totalChapters) {
        continueText.textContent = `축하합니다! 성경 66권 전체 완독 완료 👑`;
      } else {
        continueText.textContent = `축하합니다! 신약 27권 전체 완독 완료 👑`;
      }
      continueBtn.onclick = null;
    }
  },

  updateTestamentTabButtons() {
    const isOTUnlocked = StorageService.isOTUnlocked ? StorageService.isOTUnlocked() : StorageService.isNTComplete();
    const otBtn = document.querySelector('.testament-tab-btn[data-testament="OT"]');
    if (otBtn) {
      otBtn.textContent = isOTUnlocked ? '구약 (39) 📖' : '구약 (39) 🔒';
    }
  },

  // ==================== 성경 목록 탭 렌더링 ====================
  renderBibleList() {
    this.updateTestamentTabButtons();
    const container = document.getElementById('bible-books-list');
    if (!container) return;

    let filtered = BIBLE_BOOKS;

    if (this.currentTestament === 'OT') {
      filtered = filtered.filter(b => b.testament === 'OT');
    } else if (this.currentTestament === 'NT') {
      filtered = filtered.filter(b => b.testament === 'NT');
    }

    if (this.searchKeyword) {
      filtered = filtered.filter(b => 
        b.name.toLowerCase().includes(this.searchKeyword) || 
        b.eng.toLowerCase().includes(this.searchKeyword)
      );
    }

    const stats = StorageService.getStats();
    const isOTUnlocked = StorageService.isOTUnlocked ? StorageService.isOTUnlocked() : StorageService.isNTComplete();

    container.innerHTML = filtered.map(book => {
      const isOT = book.testament === 'OT';
      const isLocked = isOT && !isOTUnlocked;
      const readInBook = stats.bookProgress[book.id] || 0;
      const isComplete = readInBook === book.chapters;

      const cardClass = isLocked ? 'book-card locked-book' : 'book-card';
      const badgeContent = isLocked 
        ? '<span class="book-lock-tag">🔒 신약 완독 필요</span>' 
        : `<span>${readInBook}/${book.chapters}</span>${isComplete ? '<span class="book-complete-stamp">★완독</span>' : ''}<span class="accordion-arrow">▼</span>`;

      return `
        <div class="${cardClass}" id="book-card-${book.id}" data-book-id="${book.id}">
          <div class="book-card-header" onclick="App.handleBookClick('${book.id}')">
            <div class="book-name-wrap">
              <span class="book-title">${book.name}</span>
              <span class="book-category-tag">${book.category}</span>
            </div>
            <div class="book-progress-badge">
              ${badgeContent}
            </div>
          </div>
          <div class="book-chapters-grid" id="grid-${book.id}">
            <!-- 챕터 버튼들 -->
          </div>
        </div>
      `;
    }).join('');
  },

  handleBookClick(bookId) {
    const book = BIBLE_BOOKS.find(b => b.id === bookId);
    if (!book) return;

    if (book.testament === 'OT' && !(StorageService.isOTUnlocked ? StorageService.isOTUnlocked() : StorageService.isNTComplete())) {
      this.showToast('신약을 다 읽으면 구약을 읽을 수 있어요 🔒🐑');
      RetroAudio.click();
      return;
    }

    this.toggleBookAccordion(bookId);
  },

  toggleBookAccordion(bookId) {
    const card = document.getElementById(`book-card-${bookId}`);
    if (!card) return;

    const isExpanded = card.classList.contains('expanded');
    if (!isExpanded) {
      this.populateChaptersGrid(bookId);
      card.classList.add('expanded');
      RetroAudio.click();
    } else {
      card.classList.remove('expanded');
      RetroAudio.click();
    }
  },

  populateChaptersGrid(bookId) {
    const book = BIBLE_BOOKS.find(b => b.id === bookId);
    const grid = document.getElementById(`grid-${bookId}`);
    if (!book || !grid) return;

    let html = `
      <div style="grid-column: 1 / -1; display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; padding-bottom: 4px; border-bottom: 1px dashed var(--border-color);">
        <span style="font-size: 11px; font-weight: 600; color: var(--text-muted);">${book.eng} · 총 ${book.chapters}장</span>
      </div>
    `;

    for (let c = 1; c <= book.chapters; c++) {
      const isRead = StorageService.isChapterRead(book.id, c);
      html += `
        <button class="chapter-btn ${isRead ? 'read' : ''}" 
                onclick="App.openReader('${book.id}', ${c})"
                id="btn-${book.id}-${c}">
          ${c}
        </button>
      `;
    }

    grid.innerHTML = html;
  },

  updateBookCardProgress(bookId) {
    const card = document.getElementById(`book-card-${bookId}`);
    const book = BIBLE_BOOKS.find(b => b.id === bookId);
    if (!card || !book) return;

    const stats = StorageService.getStats();
    const readInBook = stats.bookProgress[book.id] || 0;
    const isComplete = readInBook === book.chapters;

    const badge = card.querySelector('.book-progress-badge');
    if (badge) {
      badge.innerHTML = `
        <span>${readInBook}/${book.chapters}</span>
        ${isComplete ? '<span class="book-complete-stamp">★완독</span>' : ''}
        <span class="accordion-arrow">▼</span>
      `;
    }
  },

  // ==================== 앱 내 성경 읽기 뷰어 (BIBLE READER) ====================
  async openReader(bookId, chapter) {
    const readerView = document.getElementById('bible-reader-view');
    const titleEl = document.getElementById('reader-current-title');
    const container = document.getElementById('reader-verses-container');
    const scrollBody = document.getElementById('reader-body');

    const book = BIBLE_BOOKS.find(b => b.id === bookId);
    if (!book) return;

    // 구약 차단 (신약 미완독 시)
    if (book.testament === 'OT' && !(StorageService.isOTUnlocked ? StorageService.isOTUnlocked() : StorageService.isNTComplete())) {
      this.showToast('신약을 다 읽으면 구약을 읽을 수 있어요 🔒🐑');
      return;
    }

    this.currentReadingBookId = bookId;
    this.currentReadingChapter = Number(chapter);
    this.hasAutoMarkedThisSession = false; // 새로운 장 열람 시 자동완독 플래그 초기화
    this.hideVerseToolbar();

    // 리더 뷰 열기
    readerView.classList.add('active');
    titleEl.textContent = `${book.name} ${chapter}장`;
    container.innerHTML = `<div class="reader-loading">말씀을 불러오는 중입니다... 📖</div>`;
    scrollBody.scrollTop = 0;

    this.updateReaderCompleteBtn();

    try {
      const data = await BibleTextService.getChapterVerses(bookId, chapter);
      const highlights = typeof BibleNotesService !== 'undefined'
        ? BibleNotesService.getHighlightsForChapter(bookId, chapter)
        : {};
      
      let html = '';
      data.verses.forEach(v => {
        const hl = highlights[v.verse];
        const hasHl = hl && hl.color && hl.color !== 'none';
        const colorClass = hasHl ? `highlighted highlight-${hl.color}` : '';
        const hasNote = hl && hl.note && hl.note.trim().length > 0;
        const noteBadge = hasNote
          ? `<button class="verse-note-badge" type="button" title="묵상 노트 보기" onclick="event.stopPropagation(); App.openVerseNoteModal('${bookId}', ${chapter}, ${v.verse})">📝</button>`
          : '';

        html += `
          <div class="verse-item ${colorClass}" data-verse="${v.verse}" onclick="App.handleVerseClick('${bookId}', ${chapter}, ${v.verse}, this)">
            <div class="verse-num">
              <span>${v.verse}</span>
              ${noteBadge}
            </div>
            <span class="verse-text">${v.text}</span>
          </div>
        `;
      });
      container.innerHTML = html;
    } catch (err) {
      container.innerHTML = `
        <div class="reader-loading" style="color: #E74C3C;">
          본문을 불러오지 못했습니다.<br>
          <span style="font-size: 11px; color: var(--text-muted);">${err.message}</span>
        </div>
      `;
    }
  },

  closeReader() {
    this.hideVerseToolbar();
    const readerView = document.getElementById('bible-reader-view');
    if (readerView) {
      readerView.classList.remove('active');
    }
    this.renderAll();
    if (this.activeTab === 'home') {
      this.checkHomeBibleGrandPopup();
    }
  },

  // 구약 완독(929장) 시 메시지함 축하 편지 발송
  checkCompletionMilestones(wasOTCompleteBefore) {
    if (typeof StorageService === 'undefined') return;
    const isNowOTComplete = StorageService.isOTComplete();
    if (!wasOTCompleteBefore && isNowOTComplete) {
      const cycle = StorageService.getBibleCycle ? StorageService.getBibleCycle() : 1;
      const sentKey = StorageService.getUserKey(`ot_msg_sent_c${cycle}`);
      if (localStorage.getItem(sentKey) !== 'true') {
        localStorage.setItem(sentKey, 'true');
        this.addNotification({
          id: `ot_complete_c${cycle}_${Date.now()}`,
          icon: '📘',
          title: `할렐루야! 제${cycle}독 구약 929장 완독을 축하드려요! 🎉`,
          text: `창세기부터 말라기까지 구약 성경 39권(929장)을 모두 통독하셨습니다! [통계 > 통독 진열장]에 📘 구약통독 뱃지가 진열되었어요. 끝까지 말씀과 함께 승리하시는 성도님을 축복합니다! 🐑✨`,
          time: '방금 전',
          read: false,
          sender: '양떼목장 찰스'
        });
        this.showToast('📘 구약 929장 완독! 메세지함에 축하 편지가 도착했어요 💌');
      }
    }
  },

  // 신구약 66권(1,189장) 완독 후 홈 화면 진입 시 특별한 대형 축하 팝업 표시 (회독당 1회)
  checkHomeBibleGrandPopup() {
    if (typeof StorageService === 'undefined') return;
    if (!StorageService.isBibleComplete()) return;
    const cycle = StorageService.getBibleCycle ? StorageService.getBibleCycle() : 1;
    const shownKey = StorageService.getUserKey(`bible_home_popup_c${cycle}`);
    if (localStorage.getItem(shownKey) === 'true') return;

    localStorage.setItem(shownKey, 'true');
    if (typeof RetroAudio !== 'undefined') RetroAudio.success();
    this.openGrandCelebrationModal({
      awardedTrophyType: 'bible_trophy',
      cycle: cycle,
      reward: 0
    });
  },

  handleCompleteAndNext() {
    const bookId = this.currentReadingBookId;
    const chapter = this.currentReadingChapter;
    const book = BIBLE_BOOKS.find(b => b.id === bookId);
    if (!book) return;
    if (book.testament === 'OT' && !(StorageService.isOTUnlocked ? StorageService.isOTUnlocked() : StorageService.isNTComplete())) return;

    const wasNTCompleteBefore = StorageService.isNTComplete();
    const wasOTCompleteBefore = StorageService.isOTComplete();

    // 현재 장 완독 처리
    const alreadyRead = StorageService.isChapterRead(bookId, chapter);
    if (!alreadyRead) {
      this.hasAutoMarkedThisSession = true;
      const beforeStage = StorageService.getCharlesStage();
      StorageService.setChapterRead(bookId, chapter, true);

      // 효과음 재생
      RetroAudio.success();

      const afterStage = StorageService.getCharlesStage();
      if (afterStage > beforeStage) {
        setTimeout(() => {
          this.showToast(`🎉 찰스 성장! [${CHARLES_STAGES[afterStage].title}]`);
        }, 800);
      }

      this.updateBookCardProgress(bookId);
      this.renderHome();
      this.renderStats();
      this.checkCompletionMilestones(wasOTCompleteBefore);
    }

    // 데이터 상에서 신약 27권 260장 전체가 방금 완독되었는지 정밀 확인
    const isNowNTComplete = StorageService.isNTComplete();
    if (!wasNTCompleteBefore && isNowNTComplete) {
      this.showToast('🎉 축하합니다! 신약 27권(260장) 전체를 완독하셨습니다! 이제 구약 39권이 열렸습니다! 👑✨');
      this.updateTestamentTabButtons();
      const ntModal = document.getElementById('nt-grand-celebration-modal');
      if (ntModal) {
        ntModal.style.display = 'flex';
      }
      this.updateReaderCompleteBtn();
      return;
    }

    // 신약의 마지막 장(요한계시록 22장)인 경우
    if (bookId === 'REV' && chapter === 22) {
      if (isNowNTComplete) {
        this.showToast('축하합니다! 신약 27권 전체를 완독하셨습니다! 이제 구약 말씀을 읽을 수 있어요 📖👑');
      } else {
        const stats = StorageService.getStats();
        const remaining = stats.ntTotal - stats.ntRead;
        this.showToast(`요한계시록의 마지막 장입니다! 📖 (아직 안 읽은 신약 말씀: ${remaining}장)`);
      }
      this.updateReaderCompleteBtn();
      return;
    }

    // 구약의 마지막 장(말라기 4장)인 경우
    if (bookId === 'MAL' && chapter === 4) {
      this.showToast('구약의 마지막 장(말라기 4장) 완독! 📖');
      this.updateReaderCompleteBtn();
      return;
    }

    // 다음 장으로 이동
    this.nextChapter(false);
  },

  nextChapter(autoMark = true) {
    if (autoMark) {
      const bookId = this.currentReadingBookId;
      const chapter = this.currentReadingChapter;
      const book = BIBLE_BOOKS.find(b => b.id === bookId);
      if (book && (book.testament !== 'OT' || (StorageService.isOTUnlocked ? StorageService.isOTUnlocked() : StorageService.isNTComplete()))) {
        const wasNTCompleteBefore = StorageService.isNTComplete();
        const wasOTCompleteBefore = StorageService.isOTComplete();
        const alreadyRead = StorageService.isChapterRead(bookId, chapter);
        if (!alreadyRead) {
          this.hasAutoMarkedThisSession = true;
          const beforeStage = StorageService.getCharlesStage();
          StorageService.setChapterRead(bookId, chapter, true);

          // 효과음 재생
          RetroAudio.success();

          const afterStage = StorageService.getCharlesStage();
          if (afterStage > beforeStage) {
            setTimeout(() => {
              this.showToast(`🎉 찰스 성장! [${CHARLES_STAGES[afterStage].title}]`);
            }, 800);
          }

          this.updateBookCardProgress(bookId);
          this.renderHome();
          this.renderStats();
          this.checkCompletionMilestones(wasOTCompleteBefore);

          // 데이터 상 신약 260장 전체 완독 달성 확인
          const isNowNTComplete = StorageService.isNTComplete();
          if (!wasNTCompleteBefore && isNowNTComplete) {
            this.showToast('🎉 축하합니다! 신약 27권(260장) 전체를 완독하셨습니다! 이제 구약 39권이 열렸습니다! 👑✨');
            this.updateTestamentTabButtons();
            const ntModal = document.getElementById('nt-grand-celebration-modal');
            if (ntModal) {
              ntModal.style.display = 'flex';
            }
          }
        }
      }
    }

    const currentBook = BIBLE_BOOKS.find(b => b.id === this.currentReadingBookId);
    if (!currentBook) return;

    if (this.currentReadingChapter < currentBook.chapters) {
      this.openReader(currentBook.id, this.currentReadingChapter + 1);
    } else {
      // 다음 책으로 넘어가기
      const currentIdx = BIBLE_BOOKS.findIndex(b => b.id === this.currentReadingBookId);
      if (currentIdx < BIBLE_BOOKS.length - 1) {
        const nextBook = BIBLE_BOOKS[currentIdx + 1];
        if (nextBook.testament === 'OT' && !(StorageService.isOTUnlocked ? StorageService.isOTUnlocked() : StorageService.isNTComplete())) {
          this.showToast('신약을 다 읽으면 구약을 읽을 수 있어요 🔒');
          return;
        }
        this.openReader(nextBook.id, 1);
      } else {
        this.showToast('성경의 마지막 장(요한계시록 22장)입니다! 👑');
      }
    }
  },

  prevChapter() {
    const currentBook = BIBLE_BOOKS.find(b => b.id === this.currentReadingBookId);
    if (!currentBook) return;

    if (this.currentReadingChapter > 1) {
      this.openReader(currentBook.id, this.currentReadingChapter - 1);
    } else {
      // 이전 책으로 넘어가기
      const currentIdx = BIBLE_BOOKS.findIndex(b => b.id === this.currentReadingBookId);
      if (currentIdx > 0) {
        const prevBook = BIBLE_BOOKS[currentIdx - 1];
        if (prevBook.testament === 'OT' && !(StorageService.isOTUnlocked ? StorageService.isOTUnlocked() : StorageService.isNTComplete())) {
          this.showToast('신약의 첫 장(마태복음 1장)입니다! 신약을 다 읽으면 구약을 읽을 수 있어요 🔒');
          return;
        }
        this.openReader(prevBook.id, prevBook.chapters);
      } else {
        this.showToast('성경의 첫 장(창세기 1장)입니다! 📖');
      }
    }
  },

  // 스크롤이 가장 아래로 내려왔을 때 자동으로 장 완독 체크
  checkReaderScrollBottom() {
    const readerView = document.getElementById('bible-reader-view');
    const scrollBody = document.getElementById('reader-body');
    if (!readerView || !readerView.classList.contains('active') || !scrollBody) return;
    if (this.hasAutoMarkedThisSession) return;

    // 본문 컨텐츠가 충분히 로드되어 스크롤이 생긴 상태인지 확인
    if (scrollBody.scrollHeight <= scrollBody.clientHeight + 20) return;

    // 바닥 35px 이내 도달 확인
    const scrollBottom = scrollBody.scrollTop + scrollBody.clientHeight;
    if (scrollBottom >= scrollBody.scrollHeight - 35) {
      this.autoMarkCurrentChapterRead();
    }
  },

  autoMarkCurrentChapterRead() {
    if (this.hasAutoMarkedThisSession) return;
    const bookId = this.currentReadingBookId;
    const chapter = this.currentReadingChapter;
    const book = BIBLE_BOOKS.find(b => b.id === bookId);
    if (!book) return;
    if (book.testament === 'OT' && !(StorageService.isOTUnlocked ? StorageService.isOTUnlocked() : StorageService.isNTComplete())) return;

    const wasNTCompleteBefore = StorageService.isNTComplete();
    const wasOTCompleteBefore = StorageService.isOTComplete();
    const alreadyRead = StorageService.isChapterRead(bookId, chapter);
    if (!alreadyRead) {
      this.hasAutoMarkedThisSession = true;
      const beforeStage = StorageService.getCharlesStage();
      StorageService.setChapterRead(bookId, chapter, true);

      // 효과음 재생
      RetroAudio.success();

      const afterStage = StorageService.getCharlesStage();
      if (afterStage > beforeStage) {
        setTimeout(() => {
          this.showToast(`🎉 찰스 성장! [${CHARLES_STAGES[afterStage].title}]`);
        }, 800);
      }

      this.updateReaderCompleteBtn();
      this.updateBookCardProgress(bookId);
      this.renderHome();
      this.renderStats();
      this.checkCompletionMilestones(wasOTCompleteBefore);

      // 데이터 상 신약 260장 전체 완독 달성 확인
      const isNowNTComplete = StorageService.isNTComplete();
      if (!wasNTCompleteBefore && isNowNTComplete) {
        this.showToast('🎉 축하합니다! 신약 27권(260장) 전체를 완독하셨습니다! 이제 구약 39권이 열렸습니다! 👑✨');
        this.updateTestamentTabButtons();
        const ntModal = document.getElementById('nt-grand-celebration-modal');
        if (ntModal) {
          ntModal.style.display = 'flex';
        }
      }
    }
  },

  updateReaderCompleteBtn() {
    const completeBtn = document.getElementById('reader-btn-complete-next');
    if (!completeBtn) return;

    const isRevLast = this.currentReadingBookId === 'REV' && this.currentReadingChapter === 22;
    const isMalLast = this.currentReadingBookId === 'MAL' && this.currentReadingChapter === 4;
    const isRead = StorageService.isChapterRead(this.currentReadingBookId, this.currentReadingChapter);
    const isNTComplete = StorageService.isNTComplete();

    if (isRevLast) {
      if (isNTComplete) {
        completeBtn.textContent = '✓ 신약 전체 완독 완료 👑';
      } else {
        completeBtn.textContent = isRead ? '✓ 요한계시록 22장 완독됨' : '✓ 다 읽음 (마지막 장)';
      }
    } else if (isMalLast) {
      completeBtn.textContent = isRead ? '✓ 말라기 4장 완독됨 📖' : '✓ 다 읽음 (구약 마지막 장)';
    } else {
      completeBtn.textContent = isRead ? '다음 장으로 ➔' : '✓ 다 읽고 다음 장으로 ➔';
    }
  },

  adjustFontSize(delta) {
    this.readerFontSize = Math.max(13, Math.min(24, this.readerFontSize + delta));
    document.documentElement.style.setProperty('--reader-font-size', `${this.readerFontSize}px`);
    localStorage.setItem('charles_reader_font_size', this.readerFontSize);
  },

  // ==================== 통계 탭 렌더링 ====================
  renderStats() {
    const stats = StorageService.getStats();
    const streak = StorageService.getStreakInfo();
    const achievements = StorageService.getAchievements();

    const totalEl = document.getElementById('stats-total-read');
    if (totalEl) totalEl.textContent = `${stats.totalRead} / ${stats.totalChapters} 장 (${stats.percent}%)`;

    const fillEl = document.getElementById('stats-progress-fill');
    if (fillEl) fillEl.style.width = `${stats.percent}%`;

    const otFill = document.getElementById('stats-ot-fill');
    if (otFill) otFill.style.width = `${stats.otPercent}%`;
    const otLabel = document.getElementById('stats-ot-label');
    if (otLabel) otLabel.textContent = `${stats.otRead}/${stats.otTotal} (${stats.otPercent}%)`;

    const ntFill = document.getElementById('stats-nt-fill');
    if (ntFill) ntFill.style.width = `${stats.ntPercent}%`;
    const ntLabel = document.getElementById('stats-nt-label');
    if (ntLabel) ntLabel.textContent = `${stats.ntRead}/${stats.ntTotal} (${stats.ntPercent}%)`;

    const streakEl = document.getElementById('stats-streak-val');
    if (streakEl) streakEl.textContent = `${streak.count}일 연속 (최대 ${streak.maxStreak}일)`;

    this.renderTrophyShowcase();
  },

  // ==================== 5. 내 정보 (프로필 & 달력) 탭 렌더링 ====================
  renderProfile() {
    const user = AuthService.getCurrentUser();
    if (!user) return;

    // 1) 유저 기본 정보
    const nickEl = document.getElementById('profile-user-nickname');
    if (nickEl) nickEl.textContent = user.nickname || user.name || '성도님';

    const subEl = document.getElementById('profile-user-sub');
    if (subEl) {
      const cellText = user.cell ? `${user.cell}` : '일반';
      const nameText = user.name ? ` (${user.name})` : '';
      subEl.textContent = `${cellText}${nameText}`;
    }

    // 2) 찰스 상태 뱃지
    const badgeEl = document.getElementById('profile-charles-badge');
    if (badgeEl) {
      const stage = StorageService.getCharlesStage();
      const info = CHARLES_STAGES[stage];
      badgeEl.textContent = `${stage}단계 · ${info.name} 🌿`;
    }

    // 3) 3대 통독 지표
    const todayStatEl = document.getElementById('profile-stat-today');
    if (todayStatEl) {
      todayStatEl.textContent = `${StorageService.getTodayReadCount()}장`;
    }

    const streakStatEl = document.getElementById('profile-stat-streak');
    if (streakStatEl) {
      const streak = StorageService.getStreakInfo();
      streakStatEl.textContent = `${streak.count}일`;
    }

    const totalStatEl = document.getElementById('profile-stat-total');
    const totalLabelEl = document.getElementById('profile-stat-total-label');
    if (totalStatEl) {
      const stats = StorageService.getStats();
      const cycle = StorageService.getBibleCycle ? StorageService.getBibleCycle() : 1;
      if (StorageService.isNTComplete()) {
        totalStatEl.textContent = `${stats.totalRead} / 1,189장`;
        if (totalLabelEl) totalLabelEl.textContent = `제${cycle}독 전체 📖`;
      } else {
        totalStatEl.textContent = `${stats.ntRead} / 260장`;
        if (totalLabelEl) totalLabelEl.textContent = `제${cycle}독 신약 📖`;
      }
    }

    // 3-1) 🏆 통독 트로피 & 뱃지 진열장 렌더링
    this.renderTrophyShowcase();

    // 4) 달력 렌더링
    this.renderReadingCalendar(this.calendarYear, this.calendarMonth);
  },

  // ==================== 🏆 성경 통독 트로피 & 뱃지 픽셀 아트 및 진열장 ====================
  getTrophyBadgeSvg(type, heightPx = 38) {
    const PIXELS = {
      nt_badge: [
        [7, 0, '#fbbf24'], [8, 0, '#fbbf24'],
        [4, 1, '#18181b'], [5, 1, '#18181b'], [6, 1, '#18181b'], [7, 1, '#f59e0b'], [8, 1, '#f59e0b'], [9, 1, '#18181b'], [10, 1, '#18181b'], [11, 1, '#18181b'],
        [3, 2, '#18181b'], [4, 2, '#f8fafc'], [5, 2, '#cbd5e1'], [6, 2, '#cbd5e1'], [7, 2, '#cbd5e1'], [8, 2, '#cbd5e1'], [9, 2, '#cbd5e1'], [10, 2, '#cbd5e1'], [11, 2, '#f8fafc'], [12, 2, '#18181b'],
        [2, 3, '#18181b'], [3, 3, '#f8fafc'], [4, 3, '#ef4444'], [5, 3, '#ef4444'], [6, 3, '#dc2626'], [7, 3, '#fde047'], [8, 3, '#facc15'], [9, 3, '#dc2626'], [10, 3, '#dc2626'], [11, 3, '#b91c1c'], [12, 3, '#cbd5e1'], [13, 3, '#18181b'],
        [2, 4, '#18181b'], [3, 4, '#cbd5e1'], [4, 4, '#ef4444'], [5, 4, '#ef4444'], [6, 4, '#dc2626'], [7, 4, '#fde047'], [8, 4, '#facc15'], [9, 4, '#dc2626'], [10, 4, '#b91c1c'], [11, 4, '#b91c1c'], [12, 4, '#cbd5e1'], [13, 4, '#18181b'],
        [2, 5, '#18181b'], [3, 5, '#cbd5e1'], [4, 5, '#ef4444'], [5, 5, '#fde047'], [6, 5, '#fde047'], [7, 5, '#fef08a'], [8, 5, '#fde047'], [9, 5, '#facc15'], [10, 5, '#f59e0b'], [11, 5, '#b91c1c'], [12, 5, '#94a3b8'], [13, 5, '#18181b'],
        [2, 6, '#18181b'], [3, 6, '#94a3b8'], [4, 6, '#dc2626'], [5, 6, '#dc2626'], [6, 6, '#dc2626'], [7, 6, '#fde047'], [8, 6, '#facc15'], [9, 6, '#b91c1c'], [10, 6, '#b91c1c'], [11, 6, '#991b1b'], [12, 6, '#94a3b8'], [13, 6, '#18181b'],
        [2, 7, '#18181b'], [3, 7, '#94a3b8'], [4, 7, '#34d399'], [5, 7, '#dc2626'], [6, 7, '#dc2626'], [7, 7, '#facc15'], [8, 7, '#f59e0b'], [9, 7, '#b91c1c'], [10, 7, '#991b1b'], [11, 7, '#10b981'], [12, 7, '#94a3b8'], [13, 7, '#18181b'],
        [3, 8, '#18181b'], [4, 8, '#cbd5e1'], [5, 8, '#10b981'], [6, 8, '#dc2626'], [7, 8, '#facc15'], [8, 8, '#d97706'], [9, 8, '#b91c1c'], [10, 8, '#059669'], [11, 8, '#cbd5e1'], [12, 8, '#18181b'],
        [3, 9, '#18181b'], [4, 9, '#94a3b8'], [5, 9, '#b91c1c'], [6, 9, '#10b981'], [7, 9, '#991b1b'], [8, 9, '#991b1b'], [9, 9, '#059669'], [10, 9, '#991b1b'], [11, 9, '#94a3b8'], [12, 9, '#18181b'],
        [4, 10, '#18181b'], [5, 10, '#cbd5e1'], [6, 10, '#991b1b'], [7, 10, '#34d399'], [8, 10, '#10b981'], [9, 10, '#991b1b'], [10, 10, '#94a3b8'], [11, 10, '#18181b'],
        [5, 11, '#18181b'], [6, 11, '#cbd5e1'], [7, 11, '#991b1b'], [8, 11, '#991b1b'], [9, 11, '#94a3b8'], [10, 11, '#18181b'],
        [6, 12, '#18181b'], [7, 12, '#f8fafc'], [8, 12, '#94a3b8'], [9, 12, '#18181b'],
        [7, 13, '#18181b'], [8, 13, '#18181b'],
        [1, 2, '#fde047'], [14, 10, '#fca5a5']
      ],
      ot_badge: [
        [7, 0, '#fef08a'], [8, 0, '#facc15'],
        [5, 1, '#18181b'], [6, 1, '#facc15'], [7, 1, '#fde047'], [8, 1, '#facc15'], [9, 1, '#f59e0b'], [10, 1, '#18181b'],
        [4, 2, '#18181b'], [5, 2, '#fde047'], [6, 2, '#2563eb'], [7, 2, '#3b82f6'], [8, 2, '#2563eb'], [9, 2, '#1d4ed8'], [10, 2, '#f59e0b'], [11, 2, '#18181b'],
        [3, 3, '#18181b'], [4, 3, '#facc15'], [5, 3, '#3b82f6'], [6, 3, '#2563eb'], [7, 3, '#fef3c7'], [8, 3, '#fde68a'], [9, 3, '#1d4ed8'], [10, 3, '#1e40af'], [11, 3, '#d97706'], [12, 3, '#18181b'],
        [2, 4, '#18181b'], [3, 4, '#fde047'], [4, 4, '#3b82f6'], [5, 4, '#fffbeb'], [6, 4, '#fef3c7'], [7, 4, '#d97706'], [8, 4, '#fffbeb'], [9, 4, '#fef3c7'], [10, 4, '#fffbeb'], [11, 4, '#1d4ed8'], [12, 4, '#d97706'], [13, 4, '#18181b'],
        [2, 5, '#18181b'], [3, 5, '#facc15'], [4, 5, '#2563eb'], [5, 5, '#fef3c7'], [6, 5, '#92400e'], [7, 5, '#d97706'], [8, 5, '#fef3c7'], [9, 5, '#92400e'], [10, 5, '#fde68a'], [11, 5, '#1d4ed8'], [12, 5, '#d97706'], [13, 5, '#18181b'],
        [2, 6, '#18181b'], [3, 6, '#facc15'], [4, 6, '#2563eb'], [5, 6, '#fffbeb'], [6, 6, '#fef3c7'], [7, 6, '#d97706'], [8, 6, '#fffbeb'], [9, 6, '#fef3c7'], [10, 6, '#fde68a'], [11, 6, '#1e40af'], [12, 6, '#b45309'], [13, 6, '#18181b'],
        [2, 7, '#18181b'], [3, 7, '#f59e0b'], [4, 7, '#1d4ed8'], [5, 7, '#fef3c7'], [6, 7, '#92400e'], [7, 7, '#d97706'], [8, 7, '#fef3c7'], [9, 7, '#92400e'], [10, 7, '#fde68a'], [11, 7, '#1e40af'], [12, 7, '#b45309'], [13, 7, '#18181b'],
        [2, 8, '#18181b'], [3, 8, '#f59e0b'], [4, 8, '#1d4ed8'], [5, 8, '#fde68a'], [6, 8, '#fef3c7'], [7, 8, '#b45309'], [8, 8, '#fde68a'], [9, 8, '#fef3c7'], [10, 8, '#f59e0b'], [11, 8, '#1e40af'], [12, 8, '#b45309'], [13, 8, '#18181b'],
        [3, 9, '#18181b'], [4, 9, '#facc15'], [5, 9, '#1d4ed8'], [6, 9, '#1e40af'], [7, 9, '#facc15'], [8, 9, '#f59e0b'], [9, 9, '#1e40af'], [10, 9, '#1e3a8a'], [11, 9, '#b45309'], [12, 9, '#18181b'],
        [4, 10, '#18181b'], [5, 10, '#f59e0b'], [6, 10, '#1e40af'], [7, 10, '#1e3a8a'], [8, 10, '#1e3a8a'], [9, 10, '#1e3a8a'], [10, 10, '#b45309'], [11, 10, '#18181b'],
        [5, 11, '#18181b'], [6, 11, '#f59e0b'], [7, 11, '#d97706'], [8, 11, '#b45309'], [9, 11, '#92400e'], [10, 11, '#18181b'],
        [6, 12, '#18181b'], [7, 12, '#18181b'], [8, 12, '#18181b'], [9, 12, '#18181b'],
        [1, 3, '#7dd3fc'], [14, 2, '#fde047']
      ],
      bible_trophy: [
        [7, 0, '#fef08a'], [8, 0, '#fde047'], [9, 0, '#fde047'],
        [6, 1, '#fef08a'], [7, 1, '#ffffff'], [8, 1, '#fde047'], [9, 1, '#facc15'], [10, 1, '#f59e0b'],
        [6, 2, '#facc15'], [7, 2, '#fde047'], [8, 2, '#facc15'], [9, 2, '#f59e0b'],
        [7, 3, '#d97706'], [9, 3, '#d97706'],
        [3, 4, '#18181b'], [4, 4, '#fde047'], [5, 4, '#fef08a'], [6, 4, '#fde047'], [7, 4, '#facc15'], [8, 4, '#facc15'], [9, 4, '#facc15'], [10, 4, '#f59e0b'], [11, 4, '#f59e0b'], [12, 4, '#d97706'], [13, 4, '#18181b'],
        [1, 5, '#facc15'], [2, 5, '#fde047'], [3, 5, '#18181b'], [4, 5, '#fef08a'], [5, 5, '#facc15'], [6, 5, '#facc15'], [7, 5, '#ef4444'], [8, 5, '#f87171'], [9, 5, '#facc15'], [10, 5, '#f59e0b'], [11, 5, '#d97706'], [12, 5, '#b45309'], [13, 5, '#18181b'], [14, 5, '#facc15'], [15, 5, '#f59e0b'],
        [1, 6, '#f59e0b'], [3, 6, '#18181b'], [4, 6, '#fde047'], [5, 6, '#facc15'], [6, 6, '#facc15'], [7, 6, '#dc2626'], [8, 6, '#ef4444'], [9, 6, '#f59e0b'], [10, 6, '#f59e0b'], [11, 6, '#d97706'], [12, 6, '#b45309'], [13, 6, '#18181b'], [15, 6, '#d97706'],
        [1, 7, '#d97706'], [2, 7, '#f59e0b'], [3, 7, '#18181b'], [4, 7, '#facc15'], [5, 7, '#facc15'], [6, 7, '#f59e0b'], [7, 7, '#f59e0b'], [8, 7, '#d97706'], [9, 7, '#d97706'], [10, 7, '#b45309'], [11, 7, '#b45309'], [12, 7, '#18181b'], [14, 7, '#d97706'], [15, 7, '#b45309'],
        [4, 8, '#18181b'], [5, 8, '#facc15'], [6, 8, '#f59e0b'], [7, 8, '#f59e0b'], [8, 8, '#d97706'], [9, 8, '#b45309'], [10, 8, '#b45309'], [11, 8, '#18181b'],
        [5, 9, '#18181b'], [6, 9, '#fde047'], [7, 9, '#facc15'], [8, 9, '#d97706'], [9, 9, '#b45309'], [10, 9, '#18181b'],
        [7, 10, '#fde047'], [8, 10, '#f59e0b'], [9, 10, '#b45309'],
        [7, 11, '#facc15'], [8, 11, '#d97706'], [9, 11, '#92400e'],
        [6, 12, '#fde047'], [7, 12, '#facc15'], [8, 12, '#f59e0b'], [9, 12, '#d97706'], [10, 12, '#b45309'],
        [4, 13, '#18181b'], [5, 13, '#78350f'], [6, 13, '#92400e'], [7, 13, '#78350f'], [8, 13, '#78350f'], [9, 13, '#78350f'], [10, 13, '#78350f'], [11, 13, '#451a03'], [12, 13, '#18181b'],
        [3, 14, '#18181b'], [4, 14, '#78350f'], [5, 14, '#78350f'], [6, 14, '#fde047'], [7, 14, '#facc15'], [8, 14, '#fde047'], [9, 14, '#facc15'], [10, 14, '#f59e0b'], [11, 14, '#451a03'], [12, 14, '#451a03'], [13, 14, '#18181b'],
        [3, 15, '#18181b'], [4, 15, '#451a03'], [5, 15, '#451a03'], [6, 15, '#451a03'], [7, 15, '#451a03'], [8, 15, '#451a03'], [9, 15, '#451a03'], [10, 15, '#451a03'], [11, 15, '#451a03'], [12, 15, '#451a03'], [13, 15, '#18181b'],
        [2, 1, '#fde047'], [14, 2, '#fef08a'], [0, 10, '#fde047'], [16, 9, '#fef08a']
      ]
    };
    const px = PIXELS[type] || PIXELS.bible_trophy;
    const rects = px.map(p => `<rect x="${p[0]}" y="${p[1]}" width="1" height="1" fill="${p[2]}" />`).join('');
    const vbW = type === 'bible_trophy' ? 17 : 16;
    const vbH = type === 'bible_trophy' ? 16 : 14;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${vbH}" shape-rendering="crispEdges" style="height: ${heightPx}px; width: auto; display: block;">${rects}</svg>`;
  },

  renderTrophyShowcase() {
    const container = document.getElementById('profile-trophy-showcase');
    if (!container || typeof TalentService === 'undefined' || typeof StorageService === 'undefined') return;

    const showcase = TalentService.getTrophyShowcase();
    const stats = StorageService.getStats();
    const cycle = showcase.currentCycle || 1;
    const claims = TalentService.getClaimedRecord();

    const ntSvg = this.getTrophyBadgeSvg('nt_badge', 36);
    const otSvg = this.getTrophyBadgeSvg('ot_badge', 36);
    const trophySvg = this.getTrophyBadgeSvg('bible_trophy', 46);

    // 1. 트로피 선반
    let trophyHtml = showcase.bibleTrophies.map(t => `
      <div class="trophy-slot-item gold" onclick="App.showToast('🏆 ${t.date || ''} 제${t.cycle}독 성경 66권 완독!')">
        <div style="filter: drop-shadow(0 2px 5px rgba(245, 158, 11, 0.3));">${trophySvg}</div>
        <div class="trophy-slot-label gold">제${t.cycle}독 완독</div>
        <div class="trophy-slot-date">${t.date || '달성'}</div>
      </div>
    `).join('');

    const hasCurrentTrophy = showcase.bibleTrophies.some(t => Number(t.cycle) === cycle);
    if (!hasCurrentTrophy) {
      trophyHtml += `
        <div class="trophy-slot-item pending" onclick="App.showToast('제${cycle}독 성경 66권 완독 진행률: ${stats.percent}% (${stats.totalRead}/1,189장)')">
          <div style="font-size: 22px; filter: grayscale(1); opacity: 0.4;">🏆</div>
          <div class="trophy-slot-label pending">제${cycle}독 진행중</div>
          <div class="trophy-mini-bar-wrap"><div class="trophy-mini-bar-fill gold" style="width: ${stats.percent}%;"></div></div>
          <div class="trophy-mini-pct gold">${stats.percent}%</div>
        </div>
      `;
    }

    // 2. 신약 뱃지 선반 (붉은색)
    let ntHtml = showcase.ntBadges.map(t => `
      <div class="trophy-slot-item red" onclick="App.showToast('📕 ${t.date || ''} ${t.cycle}독 신약통독 뱃지 획득!')">
        ${ntSvg}
        <div class="trophy-slot-label red">${t.cycle}독 신약</div>
        <div class="trophy-slot-date">${t.date || '획득'}</div>
      </div>
    `).join('');

    const hasCurrentNt = showcase.ntBadges.some(t => Number(t.cycle) === cycle);
    if (!hasCurrentNt) {
      ntHtml += `
        <div class="trophy-slot-item pending" onclick="App.showToast('${cycle}독 신약 진행률: ${stats.ntPercent}% (${stats.ntRead}/260장)')">
          <div style="font-size: 18px; filter: grayscale(1); opacity: 0.4;">📕</div>
          <div class="trophy-slot-label pending">${cycle}독 신약</div>
          <div class="trophy-mini-bar-wrap"><div class="trophy-mini-bar-fill red" style="width: ${stats.ntPercent}%;"></div></div>
          <div class="trophy-mini-pct red">${stats.ntPercent}%</div>
        </div>
      `;
    }

    // 3. 구약 뱃지 선반 (푸른색)
    let otHtml = showcase.otBadges.map(t => `
      <div class="trophy-slot-item blue" onclick="App.showToast('📘 ${t.date || ''} ${t.cycle}독 구약통독 뱃지 획득!')">
        ${otSvg}
        <div class="trophy-slot-label blue">${t.cycle}독 구약</div>
        <div class="trophy-slot-date">${t.date || '획득'}</div>
      </div>
    `).join('');

    const hasCurrentOt = showcase.otBadges.some(t => Number(t.cycle) === cycle);
    if (!hasCurrentOt) {
      otHtml += `
        <div class="trophy-slot-item pending" onclick="App.showToast('${cycle}독 구약 진행률: ${stats.otPercent}% (${stats.otRead}/929장)')">
          <div style="font-size: 18px; filter: grayscale(1); opacity: 0.4;">📘</div>
          <div class="trophy-slot-label pending">${cycle}독 구약</div>
          <div class="trophy-mini-bar-wrap"><div class="trophy-mini-bar-fill blue" style="width: ${stats.otPercent}%;"></div></div>
          <div class="trophy-mini-pct blue">${stats.otPercent}%</div>
        </div>
      `;
    }

    const canStartNewCycle = StorageService.isBibleComplete();
    const cycleBtnHtml = canStartNewCycle
      ? `<button type="button" class="btn-new-bible-cycle" onclick="App.handleStartNewBibleCycle()">🔄 제${cycle + 1}독 새 출발하기</button>`
      : '';

    container.innerHTML = `
      <div class="trophy-showcase-header">
        <div class="trophy-showcase-title">
          <span>🏆</span> 나의 성경 통독 진열장
          <span class="trophy-showcase-cycle-tag">(현재 제${cycle}독)</span>
        </div>
        <div class="trophy-summary-pills">
          <span class="trophy-pill gold">🏆 트로피 ${showcase.bibleTrophies.length}</span>
          <span class="trophy-pill red">📕 신약 ${showcase.ntBadges.length}</span>
          <span class="trophy-pill blue">📘 구약 ${showcase.otBadges.length}</span>
        </div>
      </div>

      <div class="trophy-shelf-title gold"><span>👑 신구약 완독 트로피 선반</span><span>1,189장</span></div>
      <div class="trophy-shelf-row gold">${trophyHtml}</div>

      <div class="trophy-shelf-title red"><span>📕 신약통독 뱃지 선반</span><span>260장</span></div>
      <div class="trophy-shelf-row red">${ntHtml}</div>

      <div class="trophy-shelf-title blue"><span>📘 구약통독 뱃지 선반</span><span>929장</span></div>
      <div class="trophy-shelf-row blue">${otHtml}</div>

      <div class="trophy-showcase-footer">
        <span style="font-size: 11px; color: var(--text-muted); font-weight: 600;">💡 통독을 완료할 때마다 진열장에 트로피와 뱃지가 평생 쌓입니다!</span>
        ${cycleBtnHtml}
      </div>
    `;
  },

  handleStartNewBibleCycle() {
    if (typeof StorageService === 'undefined') return;
    const currentCycle = StorageService.getBibleCycle ? StorageService.getBibleCycle() : 1;
    const ok = confirm(
      `🎉 제${currentCycle}독 성경 전체 완독을 축하드립니다!\n\n` +
      `[제${currentCycle + 1}독 새 출발]을 시작하시겠습니까?\n` +
      `• 지금까지 모은 트로피·뱃지 진열장, 일별 통독 캘린더, 연속 통독, 찰스 단계, 달란트·아이템은 100% 그대로 유지됩니다.\n` +
      `• 성경 66권 장별 체크만 새 회독을 위해 초기화됩니다.`
    );
    if (!ok) return;

    const res = StorageService.startNewBibleCycle();
    if (res && res.success) {
      if (typeof RetroAudio !== 'undefined') RetroAudio.success();
      this.showToast(`🔄 제${res.nextCycle}독 성경 통독이 시작되었습니다! 힘차게 도전해요! 🐑✨`);
      this.renderStats();
      this.renderProfileStats();
      this.renderBibleList();
      this.renderHomeTalents();
    }
  },

  openGrandCelebrationModal(res) {
    const modal = document.getElementById('nt-grand-celebration-modal');
    if (!modal) return;
    const iconEl = document.getElementById('grand-celebration-icon');
    const titleEl = document.getElementById('grand-celebration-title');
    const verseEl = document.getElementById('grand-celebration-verse');
    const rewardBox = document.getElementById('grand-celebration-reward-box');
    const otUnlockEl = document.getElementById('grand-celebration-ot-unlock');

    const type = res.awardedTrophyType || 'nt_badge';
    const cycle = res.cycle || 1;
    const badgeSvg = this.getTrophyBadgeSvg(type, 64);

    if (type === 'nt_badge') {
      if (iconEl) iconEl.innerHTML = badgeSvg;
      if (titleEl) titleEl.textContent = `할렐루야! 제${cycle}독 신약 완독!`;
      if (verseEl) verseEl.innerHTML = `"잘하였도다 착하고 충성된 종아<br>네가 적은 일에 충성하였으매<br>내가 많은 것을 네게 맡기리니<br>네 주인의 즐거움에 참여할지어다"<br><span style="font-size: 10.5px; opacity: 0.8;">- 마태복음 25:21 -</span>`;
      if (rewardBox) {
        rewardBox.innerHTML = res.reward > 0
          ? `<span>🎉 완독 보상:</span> <span>+${res.reward} 달란트 & 📕 신약 뱃지!</span>`
          : `<span>🎉 완독 보상:</span> <span>📕 신약통독 뱃지 획득!</span>`;
      }
      if (otUnlockEl) {
        otUnlockEl.style.display = 'none';
      }
    } else if (type === 'ot_badge') {
      if (iconEl) iconEl.innerHTML = badgeSvg;
      if (titleEl) titleEl.textContent = `놀라워요! 제${cycle}독 구약 완독!`;
      if (verseEl) verseEl.innerHTML = `"주의 말씀은 내 발에 등이요<br>내 길에 빛이니이다"<br><span style="font-size: 10.5px; opacity: 0.8;">- 시편 119:105 -</span>`;
      if (rewardBox) rewardBox.innerHTML = `<span>🎉 완독 보상:</span> <span>📘 구약통독 뱃지 획득!</span>`;
      if (otUnlockEl) otUnlockEl.style.display = 'none';
    } else {
      if (iconEl) iconEl.innerHTML = badgeSvg;
      if (titleEl) titleEl.textContent = `영광의 완독! 제${cycle}독 성경 66권!`;
      if (verseEl) verseEl.innerHTML = `"나는 선한 싸움을 싸우고<br>나의 달려갈 길을 마치고<br>믿음을 지켰으니"<br><span style="font-size: 10.5px; opacity: 0.8;">- 디모데후서 4:7 -</span>`;
      if (rewardBox) rewardBox.innerHTML = `<span>🎉 완독 보상:</span> <span>🏆 어린양 트로피 획득!</span>`;
      if (otUnlockEl) {
        otUnlockEl.style.display = 'block';
        otUnlockEl.textContent = `🔄 [통계 > 진열장]에서 제${cycle + 1}독 새 출발 가능!`;
      }
    }

    modal.style.display = 'flex';
  },

  renderReadingCalendar(year, month) {
    const titleEl = document.getElementById('calendar-month-title');
    const gridEl = document.getElementById('calendar-days-grid');
    if (!titleEl || !gridEl) return;

    titleEl.textContent = `${year}년 ${month}월`;

    // 1일의 요일 (0: 일요일, 6: 토요일)
    const firstDayIndex = new Date(year, month - 1, 1).getDay();
    // 해당 월의 총 일수
    const totalDays = new Date(year, month, 0).getDate();

    const todayStr = StorageService.getTodayDateStr();
    let html = '';

    // 1일 이전의 빈 칸
    for (let i = 0; i < firstDayIndex; i++) {
      html += `<div class="calendar-day empty"></div>`;
    }

    // 1일부터 말일까지 셀 생성
    for (let day = 1; day <= totalDays; day++) {
      const mStr = String(month).padStart(2, '0');
      const dStr = String(day).padStart(2, '0');
      const dateStr = `${year}-${mStr}-${dStr}`;

      const count = StorageService.getDailyReadCount(dateStr);

      let levelClass = 'level-0';
      if (count >= 5) levelClass = 'level-3';
      else if (count >= 3) levelClass = 'level-2';
      else if (count >= 1) levelClass = 'level-1';

      const isToday = dateStr === todayStr;
      const isSelected = this.selectedDateStr === dateStr;

      html += `
        <div class="calendar-day ${levelClass} ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}"
             onclick="App.selectCalendarDate('${dateStr}', ${count})"
             title="${dateStr}: ${count}장 통독">
          <span>${day}</span>
          ${count > 0 ? `<span class="calendar-day-count">${count}장</span>` : ''}
        </div>
      `;
    }

    gridEl.innerHTML = html;
  },

  selectCalendarDate(dateStr, count) {
    this.selectedDateStr = dateStr;
    const infoEl = document.getElementById('calendar-selected-info');
    if (infoEl) {
      if (count > 0) {
        infoEl.innerHTML = `<strong>${dateStr}</strong>: 총 <strong>${count}장</strong>의 말씀을 통독했어요! 🌿✨`;
      } else {
        infoEl.innerHTML = `<strong>${dateStr}</strong>: 통독 기록이 없습니다. (0장)`;
      }
    }

    // 선택된 셀 포커스 갱신
    document.querySelectorAll('.calendar-day').forEach(el => {
      if (el.getAttribute('title') && el.getAttribute('title').startsWith(dateStr)) {
        el.classList.add('selected');
      } else {
        el.classList.remove('selected');
      }
    });
  },

  changeCalendarMonth(delta) {
    let m = this.calendarMonth + delta;
    let y = this.calendarYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    this.calendarYear = y;
    this.calendarMonth = m;
    this.renderReadingCalendar(y, m);
  },

  resetCalendarToToday() {
    const now = new Date();
    this.calendarYear = now.getFullYear();
    this.calendarMonth = now.getMonth() + 1;
    this.selectedDateStr = StorageService.getTodayDateStr();
    this.renderReadingCalendar(this.calendarYear, this.calendarMonth);
    const count = StorageService.getDailyReadCount(this.selectedDateStr);
    this.selectCalendarDate(this.selectedDateStr, count);
  },

  // ==================== 설정 탭 렌더링 ====================
  renderSettings() {
    const user = AuthService.getCurrentUser();
    const idEl = document.getElementById('settings-user-id');
    if (idEl && user) {
      idEl.textContent = user.id || '-';
    }
    const nameEl = document.getElementById('settings-user-name');
    if (nameEl && user) {
      nameEl.textContent = user.name || '찰스';
    }
    const nickEl = document.getElementById('settings-user-nickname');
    if (nickEl && user) {
      nickEl.textContent = user.nickname || user.name || '-';
    }
    const cellEl = document.getElementById('settings-user-cell');
    if (cellEl && user) {
      cellEl.textContent = user.cell || '일반';
    }
    const regDateEl = document.getElementById('settings-reg-date');
    if (regDateEl && user) {
      regDateEl.textContent = user.registeredAt ? user.registeredAt.slice(0, 10) : '-';
    }
    const verEl = document.getElementById('settings-app-version');
    if (verEl) {
      verEl.textContent = `${this.APP_VERSION || 'v8.8'} (최신)`;
    }
  },

  // ==================== 소식 및 알림 & 운영자 메시지 관리 ====================
  cloudAdminMessages: [],
  currentDetailMessage: null,
  latestInAppMsgId: null,
  hasInitializedMsgFetch: false,
  _realtimeSubscribed: false,

  // ==================== 모바일 웹앱(PWA) 서비스 워커 & 휴대전화 푸시 알림 ====================
  async initServiceWorkerAndPush() {
    this.updatePushPermButtonUI();
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      console.log('🔔 [ServiceWorker] 등록 완료:', reg.scope);

      // 서비스 워커에서 알림 클릭 시 메세지함 모달 즉시 오픈
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data && event.data.type === 'OPEN_MESSAGES_MODAL') {
          const msgOverlay = document.getElementById('message-modal-overlay');
          if (msgOverlay) {
            msgOverlay.style.display = 'flex';
            this.updatePushPermButtonUI();
            this.fetchCloudAdminMessages();
            this.renderNotifications();
          }
        }
      });

      // 이미 알림 권한이 허용된 상태라면 자동으로 푸시 구독키 최신화
      this.syncPushSubscriptionIfGranted();
    } catch (err) {
      console.warn('ServiceWorker 등록 건너뜀:', err);
    }
  },

  urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  },

  updatePushPermButtonUI() {
    const btn = document.getElementById('btn-toggle-push-perm');
    if (!btn) return;

    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        btn.textContent = '🔔 알림 켜짐 ✓';
        btn.classList.add('active');
      } else if (Notification.permission === 'denied') {
        btn.textContent = '🔕 알림 차단됨';
        btn.classList.remove('active');
      } else {
        btn.textContent = '🔔 알림 켜기';
        btn.classList.remove('active');
      }
    } else {
      btn.textContent = '🔔 알림 켜기';
      btn.classList.remove('active');
    }
  },

  async requestPushNotificationPermission() {
    RetroAudio.click();

    if (typeof window === 'undefined' || !('Notification' in window)) {
      alert(
        '📱 현재 브라우저 창에서는 휴대전화 알림을 바로 켤 수 없습니다.\n\n' +
        '• 아이폰(Safari): 하단 [공유] 버튼 ➔ [홈 화면에 추가]로 설치한 웹앱에서 실행해 주세요 (iOS 16.4 이상).\n' +
        '• 안드로이드: Chrome 브라우저 또는 [홈 화면에 추가]한 웹앱에서 이용해 주세요.'
      );
      return;
    }

    if (Notification.permission === 'granted') {
      await this.subscribeUserToPush();
      this.updatePushPermButtonUI();
      this.showSystemNotification(
        '찰스 바이블 알림 켜짐 🔔',
        '휴대전화 알림이 정상 작동 중입니다! 친구의 응원이나 공지가 오면 알려드려요 🐑🌿',
        'charles-push-check'
      );
      this.showToast('🔔 휴대전화 알림이 이미 켜져 있습니다!');
      return;
    }

    if (Notification.permission === 'denied') {
      alert(
        '🔕 브라우저에서 알림 권한이 차단되어 있습니다.\n\n' +
        '휴대전화 [설정 ➔ 애플리케이션/웹앱 ➔ 알림] 또는 브라우저 주소창 왼쪽 자물쇠 아이콘에서 [알림 권한]을 [허용]으로 변경해 주세요.'
      );
      this.updatePushPermButtonUI();
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      this.updatePushPermButtonUI();

      if (permission === 'granted') {
        await this.subscribeUserToPush();
        this.showSystemNotification(
          '찰스 바이블 알림 설정 완료 🔔',
          '이제 친구의 풀 응원이나 소식이 도착하면 휴대전화 알림창으로 알려드려요! 🐑🌿',
          'charles-push-welcome'
        );
        this.showToast('🔔 휴대전화 알림이 켜졌습니다!');
      } else {
        this.showToast('알림 권한이 허용되지 않았습니다.');
      }
    } catch (err) {
      console.warn('알림 권한 요청 오류:', err);
      this.showToast('알림 권한 요청 중 오류가 발생했습니다.');
    }
  },

  async syncPushSubscriptionIfGranted() {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      await this.subscribeUserToPush();
    }
  },

  // ==================== 🔔 앱 진입 시 푸시 알람 동의 안내 팝업 제어 ====================
  getPushPromptHideKey() {
    const user = (typeof AuthService !== 'undefined') ? AuthService.getCurrentUser() : null;
    const uid = (user && user.id) ? user.id : 'guest';
    return `charles_user_${uid}_hide_push_prompt`;
  },

  shouldShowPushPromptModal() {
    if (typeof AuthService === 'undefined' || !AuthService.isAuthenticated()) return false;

    // '다시 보지 않기' 체크 여부 확인 (유저별 + 기기 공통 키 모두 확인)
    const userKey = this.getPushPromptHideKey();
    if (localStorage.getItem(userKey) === 'true' || localStorage.getItem('charles_hide_push_prompt') === 'true') {
      return false;
    }

    // 이미 브라우저/웹앱에서 알림 권한이 허용된 상태라면 팝업 불필요
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      return false;
    }

    return true;
  },

  checkAndShowPushPromptModal() {
    if (!this.shouldShowPushPromptModal()) return;
    const modal = document.getElementById('push-permission-prompt-modal');
    if (!modal) return;

    const chk = document.getElementById('chk-push-prompt-hide');
    if (chk) chk.checked = false;

    modal.style.display = 'flex';

    if (!modal.dataset.backdropBound) {
      modal.dataset.backdropBound = 'true';
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          this.closePushPromptModal();
        }
      });
    }
  },

  savePushPromptHidePreferenceIfChecked() {
    const chk = document.getElementById('chk-push-prompt-hide');
    if (chk && chk.checked) {
      localStorage.setItem(this.getPushPromptHideKey(), 'true');
      localStorage.setItem('charles_hide_push_prompt', 'true');
    }
  },

  async confirmPushPromptModal() {
    this.savePushPromptHidePreferenceIfChecked();
    const modal = document.getElementById('push-permission-prompt-modal');
    if (modal) modal.style.display = 'none';

    await this.requestPushNotificationPermission();
  },

  closePushPromptModal() {
    RetroAudio.click();
    this.savePushPromptHidePreferenceIfChecked();
    const modal = document.getElementById('push-permission-prompt-modal');
    if (modal) modal.style.display = 'none';
  },

  async subscribeUserToPush() {
    if (typeof window === 'undefined') return null;
    const currentUser = (typeof AuthService !== 'undefined') ? AuthService.getCurrentUser() : null;
    if (!currentUser || !currentUser.id) return null;

    let sub = null;
    try {
      if ('serviceWorker' in navigator && 'PushManager' in window) {
        const reg = await navigator.serviceWorker.ready;
        sub = await reg.pushManager.getSubscription();

        // 🔐 VAPID 키 교체 대응: 이전 키로 만든 구독이면 해지 후 새 키로 재구독
        if (sub && this.VAPID_PUBLIC_KEY) {
          try {
            const newKey = this.urlBase64ToUint8Array(this.VAPID_PUBLIC_KEY);
            const curBuf = sub.options && sub.options.applicationServerKey;
            if (curBuf) {
              const cur = new Uint8Array(curBuf);
              const same = cur.length === newKey.length && cur.every((v, i) => v === newKey[i]);
              if (!same) {
                const oldEndpoint = sub.endpoint;
                await sub.unsubscribe();
                sub = null;
                if (typeof supabaseClient !== 'undefined' && supabaseClient && oldEndpoint) {
                  supabaseClient.from('user_push_subscriptions').delete().eq('endpoint', oldEndpoint).then(() => { });
                }
                console.log('🔔 [WebPush] 이전 VAPID 키 구독을 해지하고 새 키로 재구독합니다.');
              }
            }
          } catch (keyErr) {
            console.warn('VAPID 키 비교 경고:', keyErr);
          }
        }

        if (!sub && this.VAPID_PUBLIC_KEY) {
          const appServerKey = this.urlBase64ToUint8Array(this.VAPID_PUBLIC_KEY);
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: appServerKey
          });
        }
      }
    } catch (err) {
      console.warn('PushManager 구독 시도 경고 (동의 상태는 기록 진행):', err);
    }

    if (typeof supabaseClient !== 'undefined' && supabaseClient) {
      try {
        if (sub) {
          const subJson = sub.toJSON();
          const endpoint = subJson.endpoint;
          if (endpoint) {
            const { error } = await supabaseClient
              .from('user_push_subscriptions')
              .upsert([{
                user_id: String(currentUser.id),
                endpoint: endpoint,
                subscription: subJson,
                user_agent: navigator.userAgent || '',
                updated_at: new Date().toISOString()
              }], { onConflict: 'endpoint' });

            if (error) {
              console.warn('푸시 구독키 DB 저장 경고:', error.message);
            } else {
              console.log('🔔 [WebPush] 기기 푸시 구독키가 클라우드에 등록되었습니다.');
            }
          }
        } else if ('Notification' in window && Notification.permission === 'granted') {
          // 브라우저 알림 권한은 허용되었으나 PushManager 구독 객체가 없는 환경에서도 알람 동의 여부 기록
          const fallbackEndpoint = `consent:${String(currentUser.id)}`;
          await supabaseClient
            .from('user_push_subscriptions')
            .upsert([{
              user_id: String(currentUser.id),
              endpoint: fallbackEndpoint,
              subscription: { consent: 'granted', endpoint: '' },
              user_agent: navigator.userAgent || '',
              updated_at: new Date().toISOString()
            }], { onConflict: 'endpoint' });
        }
      } catch (dbErr) {
        console.warn('푸시 동의 DB 기록 건너뜀:', dbErr);
      }
    }

    return sub;
  },

  async triggerWebPush(payload) {
    if (typeof supabaseClient === 'undefined' || !supabaseClient || !supabaseClient.functions) return;
    try {
      await supabaseClient.functions.invoke('hyper-service', {
        body: payload
      });
    } catch (err) {
      // Edge Function 미배포 상태에서도 기본 앱 동작에 영향이 없도록 조용히 처리
      console.warn('백그라운드 Web Push 호출 건너뜀:', err);
    }
  },

  showSystemNotification(title, body, tag = 'charles-bible-notif') {
    if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
      return;
    }
    const notifTitle = title || '찰스 바이블 🌿';
    const notifOptions = {
      body: body || '새 응원 메세지가 도착했습니다!',
      icon: 'favicon.png',
      badge: 'favicon.png',
      tag: tag,
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url: './index.html?openMessages=1' }
    };

    try {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready.then((reg) => {
          if (reg && reg.showNotification) {
            reg.showNotification(notifTitle, notifOptions).catch(() => {
              try { new Notification(notifTitle, notifOptions); } catch (e) {}
            });
          } else {
            try { new Notification(notifTitle, notifOptions); } catch (e) {}
          }
        }).catch(() => {
          try { new Notification(notifTitle, notifOptions); } catch (e) {}
        });
      } else {
        new Notification(notifTitle, notifOptions);
      }
    } catch (e) {}
  },

  // 유저 간 풀/응원 메시지인지 판별 (관리자 로그에는 남기지 않고 수신 유저 로컬에만 기록)
  isCheerMessage(msg) {
    if (!msg) return false;
    const title = String(msg.title || '').trim();
    const content = String(msg.content || '').trim();
    if (title.startsWith('띵동~') || title.includes('응원과 함께 풀을 보냈어요')) {
      return true;
    }
    if (msg.target_type === 'USER' && content.includes('찰스를 위한 싱싱한 풀') && content.includes('응원을 보냈어요')) {
      return true;
    }
    return false;
  },

  // 클라우드에서 도착한 응원 메시지를 수신 유저의 개인 로컬 알림함으로 즉시 흡수
  absorbCheerMessageToLocal(m) {
    if (!m || !m.id) return false;
    const notifs = this.getNotifications();
    const localId = 'cheer_' + String(m.id);
    if (notifs.some(n => String(n.id) === localId)) {
      return false; // 이미 흡수된 응원 메시지
    }

    const dateStr = m.created_at ? new Date(m.created_at).toLocaleString('ko-KR', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }) : '방금 전';

    const newNotif = {
      id: localId,
      icon: '🌿',
      isCheer: true,
      sender: m.sender_name || '양떼목장 친구',
      title: m.title || '띵동~ 응원과 함께 풀을 보냈어요!',
      text: m.content || '',
      time: dateStr,
      read: false
    };

    notifs.unshift(newNotif);
    this.saveNotificationsList(notifs);
    return newNotif;
  },

  // 💌 유저 간 말씀 카드 선물 메시지인지 판별 (관리자 로그에 남지 않도록 수신 즉시 로컬 흡수 & DB 정리)
  isVerseGiftMessage(msg) {
    if (!msg) return false;
    const content = String(msg.content || msg.text || '').trim();
    return content.startsWith('[VERSE_CARD_V1]') || !!msg.isVerseGift;
  },

  parseVerseGiftPayload(msg) {
    if (!msg) return null;
    if (msg.verseGift && typeof msg.verseGift === 'object') return msg.verseGift;
    const raw = String(msg.content || msg.text || '').trim();
    if (!raw.startsWith('[VERSE_CARD_V1]')) return null;
    try {
      const parsed = JSON.parse(raw.slice('[VERSE_CARD_V1]'.length));
      return (parsed && typeof parsed === 'object') ? parsed : null;
    } catch (e) {
      return null;
    }
  },

  absorbVerseGiftToLocal(m) {
    if (!m || !m.id) return false;
    const payload = this.parseVerseGiftPayload(m);
    if (!payload) return false;

    const notifs = this.getNotifications();
    const localId = 'verse_' + String(m.id);
    if (notifs.some(n => String(n.id) === localId)) {
      return false;
    }

    const dateStr = m.created_at ? new Date(m.created_at).toLocaleString('ko-KR', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }) : '방금 전';

    const verseGift = {
      id: localId,
      bookId: payload.bookId || 'MAT',
      bookName: payload.bookName || '성경',
      chapter: Number(payload.chapter) || 1,
      verse: Number(payload.verse) || 1,
      verseText: payload.verseText || '',
      note: payload.note || '',
      theme: payload.theme || 'default',
      senderId: payload.senderId || '',
      senderName: payload.senderName || m.sender_name || '양떼목장 친구',
      createdAt: payload.createdAt || m.created_at || new Date().toISOString()
    };

    const newNotif = {
      id: localId,
      icon: '💌',
      isVerseGift: true,
      verseGift,
      sender: verseGift.senderName,
      title: m.title || `💌 ${verseGift.senderName}님이 ${verseGift.bookName} ${verseGift.chapter}:${verseGift.verse} 말씀을 보냈어요!`,
      text: verseGift.verseText,
      time: dateStr,
      read: false
    };

    notifs.unshift(newNotif);
    this.saveNotificationsList(notifs);
    return newNotif;
  },

  // Supabase Realtime 구독: 상대방이 응원을 보내거나 새 공지가 등록되면 실시간 수신!
  setupRealtimeMessages() {
    if (typeof supabaseClient === 'undefined' || !supabaseClient) return;
    if (this._realtimeSubscribed) return;
    try {
      this._realtimeSubscribed = true;
      supabaseClient
        .channel('public:admin_messages_realtime')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'admin_messages' }, (payload) => {
          const currentUser = (typeof AuthService !== 'undefined') ? AuthService.getCurrentUser() : null;
          const newRow = payload.new;
          if (!newRow) return;

          const isForMe = newRow.target_type === 'ALL' || (currentUser && String(newRow.target_user_id).toLowerCase() === String(currentUser.id).toLowerCase());
          if (isForMe) {
            console.log('⚡ [Realtime] 내게 온 새 메세지 수신:', newRow.title);
            this.fetchCloudAdminMessages();
          }
        })
        .subscribe((status) => {
          console.log('⚡ [Realtime] admin_messages 채널 상태:', status);
        });
    } catch (e) {
      console.warn('Realtime 채널 구독 건너뜀:', e);
    }
  },

  // 상단 적극적 인앱 알림 배너 팝업 & 휴대전화 시스템 알림 호출
  triggerInAppNotification(msg) {
    if (!msg) return;
    const banner = document.getElementById('inapp-push-banner');
    if (!banner) return;

    this.latestInAppMsgId = msg.id;
    this.latestInAppMsgIsSystem = !!msg.isSystem;

    const titleEl = document.getElementById('inapp-push-title');
    const descEl = document.getElementById('inapp-push-desc');
    const iconEl = banner.querySelector('.inapp-push-icon-box');

    const isCheer = msg.isCheer || this.isCheerMessage(msg);
    const isVerseGift = msg.isVerseGift || this.isVerseGiftMessage(msg);
    if (iconEl) iconEl.textContent = isVerseGift ? '💌' : (isCheer ? '🌿' : (msg.target_type === 'USER' ? '💌' : '📢'));
    if (titleEl) titleEl.textContent = msg.title || '새 알림이 도착했어요!';
    if (descEl) {
      let summary = '';
      if (isVerseGift) {
        const vg = this.parseVerseGiftPayload(msg);
        summary = vg ? `"${(vg.verseText || '').slice(0, 34)}"` : '터치하여 말씀 카드를 펼쳐보세요!';
      } else {
        const rawBody = msg.content || msg.text || '';
        summary = rawBody.split('\n')[0].slice(0, 38);
      }
      descEl.textContent = summary || '터치하여 메세지를 확인해보세요.';
    }

    // 배너 렌더링 & 슬라이드 다운
    banner.style.display = 'flex';
    RetroAudio.click();

    // 헤더 편지 봉투 흔들림 효과
    const msgBtn = document.getElementById('btn-open-messages');
    if (msgBtn) {
      msgBtn.classList.add('envelope-wobble');
    }

    // 7초 후 자동 닫기 (백그라운드 Web Push와 중복 방지를 위해 인앱에서는 시스템 알림 미호출)
    if (this.inAppBannerTimer) clearTimeout(this.inAppBannerTimer);
    this.inAppBannerTimer = setTimeout(() => {
      this.closeInAppPushBanner();
    }, 7000);
  },

  closeInAppPushBanner() {
    const banner = document.getElementById('inapp-push-banner');
    if (banner) banner.style.display = 'none';
    if (this.inAppBannerTimer) clearTimeout(this.inAppBannerTimer);
  },

  // 말씀 읽으러 가기 (성경 뷰어로 직행하거나 성경 탭 전환, 대상 메시지 자동 읽음 처리)
  goToReadBible(msgId = null, isSystem = false) {
    RetroAudio.click();

    // 열려있는 메시지 또는 클릭된 메시지 즉시 자동 읽음 처리
    if (msgId) {
      if (isSystem) this.markNotifRead(msgId);
      else this.markAdminMsgRead(msgId);
    } else if (this.currentDetailMessage) {
      if (this.currentDetailMessage.isSystem) this.markNotifRead(this.currentDetailMessage.id);
      else this.markAdminMsgRead(this.currentDetailMessage.id);
    }

    this.closeInAppPushBanner();
    this.closeMessageDetail(false);
    const msgOverlay = document.getElementById('message-modal-overlay');
    if (msgOverlay) msgOverlay.style.display = 'none';

    // 1순위: 이어 읽을 신약 다음 장 탐색
    let nextBook = null;
    let nextChapter = 1;
    if (typeof BIBLE_BOOKS !== 'undefined' && Array.isArray(BIBLE_BOOKS)) {
      const ntBooks = BIBLE_BOOKS.filter(b => b.testament === 'NT');
      for (const book of ntBooks) {
        for (let c = 1; c <= book.chapters; c++) {
          if (!StorageService.isChapterRead(book.id, c)) {
            nextBook = book;
            nextChapter = c;
            break;
          }
        }
        if (nextBook) break;
      }

      // 신약 완독 또는 2독 이상 재도전 시: 구약 다음 장 탐색
      if (!nextBook && (StorageService.isOTUnlocked ? StorageService.isOTUnlocked() : StorageService.isNTComplete())) {
        const otBooks = BIBLE_BOOKS.filter(b => b.testament === 'OT');
        for (const book of otBooks) {
          for (let c = 1; c <= book.chapters; c++) {
            if (!StorageService.isChapterRead(book.id, c)) {
              nextBook = book;
              nextChapter = c;
              break;
            }
          }
          if (nextBook) break;
        }
      }
    }

    if (nextBook) {
      this.openReader(nextBook.id, nextChapter);
      this.showToast(`📖 ${nextBook.name} ${nextChapter}장으로 이동했어요!`);
    } else {
      this.switchTab('bible');
      this.showToast('📖 성경 목록으로 이동했어요!');
    }
  },

  // Supabase admin_messages 테이블에서 공지사항 및 어린양의 메세지 가져오기
  // (풀/응원 메시지는 수신 즉시 유저 로컬 알림으로 흡수하고 DB에서 삭제하여 관리자 로그에 남지 않게 처리)
  async fetchCloudAdminMessages() {
    if (typeof supabaseClient === 'undefined' || !supabaseClient) {
      return;
    }

    try {
      const user = (typeof AuthService !== 'undefined') ? AuthService.getCurrentUser() : null;
      let query = supabaseClient.from('admin_messages').select('*');

      if (user && user.id) {
        // 전체 공지(ALL) 또는 현재 사용자 본인(USER)에게 온 쪽지
        query = query.or(`target_type.eq.ALL,target_user_id.eq.${user.id}`);
      } else {
        query = query.eq('target_type', 'ALL');
      }

      const { data, error } = await query
        .order('created_at', { ascending: false })
        .limit(40);

      if (!error && Array.isArray(data)) {
        const cheerRows = [];
        const verseGiftRows = [];
        const adminRows = [];

        data.forEach(m => {
          if (this.isVerseGiftMessage(m)) {
            verseGiftRows.push(m);
          } else if (this.isCheerMessage(m)) {
            cheerRows.push(m);
          } else {
            adminRows.push(m);
          }
        });

        // 1) 내게 도착한 풀/응원 및 말씀 선물 메시지는 유저 로컬 알림으로 흡수 후 Supabase DB에서 즉시 삭제!
        let newlyAbsorbedUserMsg = null;
        if (user && user.id && (cheerRows.length > 0 || verseGiftRows.length > 0)) {
          const consumedIds = [];

          const myCheers = cheerRows.filter(m => String(m.target_user_id).toLowerCase() === String(user.id).toLowerCase());
          for (let i = myCheers.length - 1; i >= 0; i--) {
            const cMsg = myCheers[i];
            const absorbed = this.absorbCheerMessageToLocal(cMsg);
            if (absorbed) {
              newlyAbsorbedUserMsg = { ...absorbed, isSystem: true, content: absorbed.text };
            }
            if (cMsg.id !== undefined && cMsg.id !== null) {
              consumedIds.push(cMsg.id);
            }
          }

          const myVerseGifts = verseGiftRows.filter(m => String(m.target_user_id).toLowerCase() === String(user.id).toLowerCase());
          for (let i = myVerseGifts.length - 1; i >= 0; i--) {
            const vMsg = myVerseGifts[i];
            const absorbed = this.absorbVerseGiftToLocal(vMsg);
            if (absorbed) {
              newlyAbsorbedUserMsg = { ...absorbed, isSystem: true, content: absorbed.text };
            }
            if (vMsg.id !== undefined && vMsg.id !== null) {
              consumedIds.push(vMsg.id);
            }
          }

          if (consumedIds.length > 0) {
            supabaseClient
              .from('admin_messages')
              .delete()
              .in('id', consumedIds)
              .then(({ error: delErr }) => {
                if (delErr) {
                  console.warn('유저 간 메시지 임시 행 정리 경고:', delErr);
                } else {
                  console.log(`💌 [응원/말씀 선물 유저 로컬 흡수 및 DB 정리 완료] (${consumedIds.length}건)`);
                }
              });
          }
        }

        // 2) 관리자 전체 공지 & 어린양의 메세지 처리
        const prevMsgs = this.cloudAdminMessages || [];
        const prevIds = new Set(prevMsgs.map(m => String(m.id)));
        const readIds = this.getReadAdminMsgIds();
        const deletedIds = this.getDeletedAdminMsgIds();

        if (newlyAbsorbedUserMsg) {
          this.triggerInAppNotification(newlyAbsorbedUserMsg);
        } else if (this.hasInitializedMsgFetch) {
          const newUnread = adminRows.filter(m => !prevIds.has(String(m.id)) && !readIds.includes(String(m.id)) && !deletedIds.includes(String(m.id)));
          if (newUnread.length > 0) {
            this.triggerInAppNotification(newUnread[0]);
          }
        } else {
          const recentUnread = adminRows.find(m => {
            if (readIds.includes(String(m.id)) || deletedIds.includes(String(m.id))) return false;
            const diffMs = Date.now() - new Date(m.created_at).getTime();
            return diffMs < 15 * 60 * 1000;
          });
          if (recentUnread) {
            setTimeout(() => this.triggerInAppNotification(recentUnread), 800);
          }
        }

        this.hasInitializedMsgFetch = true;
        this.cloudAdminMessages = adminRows;
        this.updateUnreadNotificationDot();

    // 저장된 말씀 카드 개수 뱃지 최신화
    const savedCountEl = document.getElementById('inbox-saved-cards-count');
    if (savedCountEl && typeof StorageService !== 'undefined' && StorageService.getSavedVerseCards) {
      savedCountEl.textContent = String(StorageService.getSavedVerseCards().length);
    }

        // 모달이 열려있는 상태라면 바로 렌더링 갱신
        const msgOverlay = document.getElementById('message-modal-overlay');
        if (msgOverlay && msgOverlay.style.display === 'flex') {
          this.renderNotifications();
        }
      }
    } catch (err) {
      // 테이블 미존재 등 예외 발생 시 조용히 무시 (콘솔 로그만 남김)
      console.warn('admin_messages 조회 건너뜀:', err);
    }
  },

  getReadAdminMsgIds() {
    try {
      return JSON.parse(localStorage.getItem('charles_read_admin_msg_ids') || '[]');
    } catch (e) {
      return [];
    }
  },

  isMessageRead(id) {
    const readIds = this.getReadAdminMsgIds();
    return readIds.includes(String(id));
  },

  markAdminMsgRead(id) {
    const readIds = this.getReadAdminMsgIds();
    if (!readIds.includes(String(id))) {
      readIds.push(String(id));
      localStorage.setItem('charles_read_admin_msg_ids', JSON.stringify(readIds));
    }
    this.renderNotifications();
    this.updateUnreadNotificationDot();

    // 저장된 말씀 카드 개수 뱃지 최신화
    const savedCountEl = document.getElementById('inbox-saved-cards-count');
    if (savedCountEl && typeof StorageService !== 'undefined' && StorageService.getSavedVerseCards) {
      savedCountEl.textContent = String(StorageService.getSavedVerseCards().length);
    }
  },

  // 로컬에서 사용자가 삭제한 메시지 ID 목록 관리
  getDeletedAdminMsgIds() {
    try {
      return JSON.parse(localStorage.getItem('charles_deleted_admin_msg_ids') || '[]');
    } catch (e) {
      return [];
    }
  },

  isMessageDeleted(id) {
    const deletedIds = this.getDeletedAdminMsgIds();
    return deletedIds.includes(String(id));
  },

  // 운영자 공지 및 어린양의 메세지(1:1 쪽지) 삭제
  deleteAdminMessage(id) {
    if (!confirm('이 메세지를 보관함에서 삭제하시겠습니까?')) {
      return;
    }

    const deletedIds = this.getDeletedAdminMsgIds();
    if (!deletedIds.includes(String(id))) {
      deletedIds.push(String(id));
      localStorage.setItem('charles_deleted_admin_msg_ids', JSON.stringify(deletedIds));
    }

    // 상세 모달이 열려있다면 닫고 목록으로 복귀
    const detailOverlay = document.getElementById('message-detail-modal-overlay');
    if (detailOverlay && detailOverlay.style.display === 'flex') {
      this.closeMessageDetail(true);
    }

    this.renderNotifications();
    this.updateUnreadNotificationDot();

    // 저장된 말씀 카드 개수 뱃지 최신화
    const savedCountEl = document.getElementById('inbox-saved-cards-count');
    if (savedCountEl && typeof StorageService !== 'undefined' && StorageService.getSavedVerseCards) {
      savedCountEl.textContent = String(StorageService.getSavedVerseCards().length);
    }
    this.showToast('메세지가 삭제되었습니다.');
  },

  // 기본 시스템 알림 및 응원 알림 개별 삭제
  deleteNotification(id) {
    if (!confirm('이 알림을 삭제하시겠습니까?')) {
      return;
    }

    const notifs = this.getNotifications();
    const updated = notifs.filter(n => String(n.id) !== String(id));
    this.saveNotificationsList(updated);
    if (updated.length === 0) {
      localStorage.setItem(this.getNotifClearedKey(), 'true');
    }

    // 상세 모달이 열려있다면 닫고 목록으로 복귀
    const detailOverlay = document.getElementById('message-detail-modal-overlay');
    if (detailOverlay && detailOverlay.style.display === 'flex') {
      this.closeMessageDetail(true);
    }

    this.renderNotifications();
    this.updateUnreadNotificationDot();

    // 저장된 말씀 카드 개수 뱃지 최신화
    const savedCountEl = document.getElementById('inbox-saved-cards-count');
    if (savedCountEl && typeof StorageService !== 'undefined' && StorageService.getSavedVerseCards) {
      savedCountEl.textContent = String(StorageService.getSavedVerseCards().length);
    }
    this.showToast('알림이 삭제되었습니다.');
  },

  // 받은 메세지 및 알림 전체 삭제
  deleteAllMessages() {
    RetroAudio.click();
    const notifs = this.getNotifications();
    const deletedIds = this.getDeletedAdminMsgIds();
    const activeAdminMsgs = (this.cloudAdminMessages || []).filter(m => !deletedIds.includes(String(m.id)));

    if (notifs.length === 0 && activeAdminMsgs.length === 0) {
      this.showToast('삭제할 메세지가 없습니다.');
      return;
    }

    if (!confirm('받은 모든 메세지와 응원 알림을 전체 삭제하시겠습니까?')) {
      return;
    }

    // 1) 로컬 알림(응원 및 시스템 알림) 전체 비우기 & 초기화 플래그 기록
    this.saveNotificationsList([]);
    localStorage.setItem(this.getNotifClearedKey(), 'true');

    // 2) 클라우드 공지/어린양 메세지 전체 삭제 목록에 등록
    activeAdminMsgs.forEach(m => {
      const strId = String(m.id);
      if (!deletedIds.includes(strId)) {
        deletedIds.push(strId);
      }
    });
    localStorage.setItem('charles_deleted_admin_msg_ids', JSON.stringify(deletedIds));

    // 상세 모달이 열려있다면 닫기
    const detailOverlay = document.getElementById('message-detail-modal-overlay');
    if (detailOverlay && detailOverlay.style.display === 'flex') {
      this.closeMessageDetail(true);
    }

    this.renderNotifications();
    this.updateUnreadNotificationDot();

    // 저장된 말씀 카드 개수 뱃지 최신화
    const savedCountEl = document.getElementById('inbox-saved-cards-count');
    if (savedCountEl && typeof StorageService !== 'undefined' && StorageService.getSavedVerseCards) {
      savedCountEl.textContent = String(StorageService.getSavedVerseCards().length);
    }
    this.showToast('🗑️ 모든 메세지가 삭제되었습니다.');
  },

  // 현재 열려있는 상세 보기 창의 메시지 삭제
  deleteCurrentDetailMessage() {
    if (!this.currentDetailMessage) return;
    if (this.currentDetailMessage.isSavedCardView) {
      if (this.currentDetailMessage.savedCardMode === 'sent') {
        if (typeof StorageService !== 'undefined' && StorageService.deleteSentVerseCard) {
          StorageService.deleteSentVerseCard(this.currentDetailMessage.id);
        }
        this.closeMessageDetail(true);
        this.switchInboxTab('cards');
        this.switchCardsSubTab('sent');
        this.showToast('보낸 편지함에서 말씀 카드를 삭제했습니다.');
      } else {
        if (typeof StorageService !== 'undefined' && StorageService.deleteSavedVerseCard) {
          StorageService.deleteSavedVerseCard(this.currentDetailMessage.id);
        }
        this.closeMessageDetail(true);
        this.switchInboxTab('cards');
        this.switchCardsSubTab('received');
        this.showToast('보관함에서 말씀 카드를 삭제했습니다.');
      }
      return;
    }
    if (this.currentDetailMessage.isSystem) {
      this.deleteNotification(this.currentDetailMessage.id);
    } else {
      this.deleteAdminMessage(this.currentDetailMessage.id);
    }
  },

  // 새로운 창으로 메세지 내용 크게 보기 (긴 본문 완벽 스크롤 지원)
  openMessageDetail(id, isSystem = false) {
    const detailOverlay = document.getElementById('message-detail-modal-overlay');
    const contentEl = document.getElementById('message-detail-content');
    const listOverlay = document.getElementById('message-modal-overlay');

    if (!detailOverlay || !contentEl) return;

    let msgData = null;

    if (isSystem) {
      const notifs = this.getNotifications();
      const item = notifs.find(n => String(n.id) === String(id));
      if (!item) return;
      this.markNotifRead(id);
      const isCheer = item.isCheer || this.isCheerMessage(item);
      const isVerseGift = item.isVerseGift || this.isVerseGiftMessage(item);
      const verseGift = isVerseGift ? this.parseVerseGiftPayload(item) : null;
      msgData = {
        id: item.id,
        isSystem: true,
        isVerseGift,
        verseGift,
        title: item.title || '시스템 알림',
        badge: isVerseGift ? '💌 말씀 카드 선물 도착!' : (isCheer ? '🌿 사랑의 응원과 양 풀 도착!' : '🔔 시스템 알림'),
        badgeClass: isVerseGift ? 'badge-verse-gift' : (isCheer ? 'badge-cheer' : 'badge-all'),
        time: item.time || '오늘',
        sender: item.sender || (isCheer || isVerseGift ? '양떼목장 친구' : '양떼목장 찰스'),
        content: item.text || ''
      };
    } else {
      const msgs = this.cloudAdminMessages || [];
      const item = msgs.find(m => String(m.id) === String(id));
      if (!item) return;
      this.markAdminMsgRead(id);
      const isUserMsg = item.target_type === 'USER';
      const isCheer = this.isCheerMessage(item);

      let badge = isUserMsg ? '💌 어린양의 메세지' : '📢 전체 공지';
      let badgeClass = isUserMsg ? 'badge-user' : 'badge-all';
      if (isCheer) {
        badge = '🌿 사랑의 응원과 양 풀 도착!';
        badgeClass = 'badge-cheer';
      }

      const dateStr = item.created_at ? new Date(item.created_at).toLocaleString('ko-KR', {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }) : '방금 전';

      msgData = {
        id: item.id,
        isSystem: false,
        title: item.title || '(제목 없음)',
        badge: badge,
        badgeClass: badgeClass,
        time: dateStr,
        sender: item.sender_name || '양떼목장 운영자',
        content: item.content || ''
      };
    }

    this.currentDetailMessage = msgData;

    const footerEl = document.getElementById('message-detail-footer');
    const saveCardBtn = document.getElementById('btn-save-verse-card');
    const replyCardBtn = document.getElementById('btn-reply-verse-card');
    const readBibleBtn = document.getElementById('btn-go-read-bible');

    if (msgData.isVerseGift && msgData.verseGift) {
      if (footerEl) footerEl.classList.add('has-verse-card-actions');
      const vg = msgData.verseGift;
      contentEl.innerHTML = `
        <div style="margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between;">
          <span class="notif-badge badge-verse-gift">💌 말씀 카드 선물</span>
          <span style="font-size: 11.5px; color: var(--text-muted, #71717a);">${msgData.time}</span>
        </div>
        ${this.buildVerseCardHtml(vg)}
      `;
      const isSaved = (typeof StorageService !== 'undefined' && StorageService.isVerseCardSaved)
        ? StorageService.isVerseCardSaved(vg.id || msgData.id)
        : false;
      if (saveCardBtn) {
        saveCardBtn.style.display = 'inline-flex';
        saveCardBtn.classList.toggle('saved', isSaved);
        saveCardBtn.textContent = isSaved ? '✅ 저장됨' : '🔖 카드 저장';
      }
      if (replyCardBtn) {
        replyCardBtn.style.display = vg.senderId ? 'inline-flex' : 'none';
      }
      if (readBibleBtn) {
        readBibleBtn.textContent = `📖 ${vg.bookName} ${vg.chapter}장 읽기`;
      }
    } else {
      if (footerEl) footerEl.classList.remove('has-verse-card-actions');
      const safeContent = (msgData.content || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>');

      contentEl.innerHTML = `
        <div class="message-detail-meta-box">
          <div style="margin-bottom: 8px;">
            <span class="notif-badge ${msgData.badgeClass}">${msgData.badge}</span>
          </div>
          <div class="message-detail-title">${msgData.title}</div>
          <div class="message-detail-info-row">
            <span>보낸이: <strong>${msgData.sender}</strong></span>
            <span>${msgData.time}</span>
          </div>
        </div>
        <div class="message-detail-content-text">${safeContent}</div>
      `;
      if (saveCardBtn) saveCardBtn.style.display = 'none';
      if (replyCardBtn) replyCardBtn.style.display = 'none';
      if (readBibleBtn) readBibleBtn.textContent = '📖 말씀 읽으러 가기';
    }

    // 목록 창은 닫고 상세 창 표시
    if (listOverlay) listOverlay.style.display = 'none';
    detailOverlay.style.display = 'flex';
  },

  // 메세지 상세 창 닫기
  closeMessageDetail(backToList = false) {
    const detailOverlay = document.getElementById('message-detail-modal-overlay');
    if (detailOverlay) {
      detailOverlay.style.display = 'none';
    }
    this.currentDetailMessage = null;

    if (backToList) {
      const listOverlay = document.getElementById('message-modal-overlay');
      if (listOverlay) {
        listOverlay.style.display = 'flex';
        this.renderNotifications();
      }
    }
  },

  getNotifStorageKey() {
    const user = (typeof AuthService !== 'undefined') ? AuthService.getCurrentUser() : null;
    if (user && user.id) {
      return `charles_user_${user.id}_notifications`;
    }
    return 'charles_notifications';
  },

  getNotifClearedKey() {
    const user = (typeof AuthService !== 'undefined') ? AuthService.getCurrentUser() : null;
    if (user && user.id) {
      return `charles_user_${user.id}_notifs_cleared`;
    }
    return 'charles_notifs_cleared';
  },

  saveNotificationsList(list) {
    const key = this.getNotifStorageKey();
    localStorage.setItem(key, JSON.stringify(list));
    localStorage.setItem('charles_notifications', JSON.stringify(list));
  },

  getNotifications() {
    const defaultNotifs = [
      {
        id: 'n1',
        icon: '🐑',
        title: '서원경 청년부 양떼목장 환영',
        text: '서원경 청년부 양떼목장에 오신 것을 환영합니다! 말씀과 함께 풍성한 은혜를 누리세요.',
        time: '방금 전',
        read: false
      },
      {
        id: 'n2',
        icon: '📖',
        title: '오늘의 성경 통독',
        text: '말씀양 찰스가 오늘의 성경 통독을 기다리고 있어요. 매일 말씀을 먹이고 찰스를 성장시켜 보세요!',
        time: '오늘',
        read: false
      },
      {
        id: 'n3',
        icon: '🌿',
        title: '청년부 축복의 메세지',
        text: '오늘 하루도 말씀 안에서 승리하는 청년부가 되길 축복합니다 ✨',
        time: '오늘',
        read: true
      }
    ];

    const key = this.getNotifStorageKey();
    const isCleared = localStorage.getItem(this.getNotifClearedKey()) === 'true';
    const saved = localStorage.getItem(key) || (!isCleared ? localStorage.getItem('charles_notifications') : null);

    if (!saved) {
      if (isCleared) return [];
      this.saveNotificationsList(defaultNotifs);
      return defaultNotifs;
    }
    try {
      let parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) return isCleared ? [] : defaultNotifs;
      // 예시 친구(다윗, 에스더 등) 언급 알림 완전 제거
      parsed = parsed.filter(n => n && n.text && !n.text.includes('다윗') && !n.text.includes('에스더') && !n.text.includes('친구로 추가'));
      if (parsed.length === 0 && !isCleared) {
        parsed = defaultNotifs;
      }
      this.saveNotificationsList(parsed);
      return parsed;
    } catch (e) {
      return isCleared ? [] : defaultNotifs;
    }
  },

  addNotification(notif) {
    const notifs = this.getNotifications();
    notifs.unshift(notif);
    this.saveNotificationsList(notifs);
    this.updateUnreadNotificationDot();

    // 저장된 말씀 카드 개수 뱃지 최신화
    const savedCountEl = document.getElementById('inbox-saved-cards-count');
    if (savedCountEl && typeof StorageService !== 'undefined' && StorageService.getSavedVerseCards) {
      savedCountEl.textContent = String(StorageService.getSavedVerseCards().length);
    }
  },

  updateUnreadNotificationDot() {
    const dot = document.getElementById('msg-unread-dot') || document.querySelector('.msg-unread-dot');
    const msgBtn = document.getElementById('btn-open-messages');

    // 1) 기본 시스템 알림 및 응원 알림 중 안 읽은 것
    const notifs = this.getNotifications();
    const unreadSysCount = notifs.filter(n => !n.read).length;

    // 2) 클라우드 운영자 공지 및 어린양의 메세지 중 안 읽은 것 (삭제된 것 제외)
    const readIds = this.getReadAdminMsgIds();
    const deletedIds = this.getDeletedAdminMsgIds();
    const activeAdminMsgs = (this.cloudAdminMessages || []).filter(m => !deletedIds.includes(String(m.id)));
    const unreadAdminCount = activeAdminMsgs.filter(m => !readIds.includes(String(m.id))).length;

    const totalUnread = unreadSysCount + unreadAdminCount;

    if (dot) {
      if (totalUnread > 0) {
        dot.textContent = totalUnread > 9 ? '9+' : String(totalUnread);
        dot.style.display = 'flex';
      } else {
        dot.textContent = '';
        dot.style.display = 'none';
      }
    }

    if (msgBtn) {
      if (totalUnread > 0) {
        msgBtn.classList.add('envelope-wobble');
      } else {
        msgBtn.classList.remove('envelope-wobble');
      }
    }
  },

  renderNotifications() {
    const listEl = document.getElementById('notifications-list');
    if (!listEl) return;

    const notifs = this.getNotifications();
    const deletedIds = this.getDeletedAdminMsgIds();
    const adminMsgs = (this.cloudAdminMessages || []).filter(m => !deletedIds.includes(String(m.id)));
    const readIds = this.getReadAdminMsgIds();

    this.updateUnreadNotificationDot();

    // 저장된 말씀 카드 개수 뱃지 최신화
    const savedCountEl = document.getElementById('inbox-saved-cards-count');
    if (savedCountEl && typeof StorageService !== 'undefined' && StorageService.getSavedVerseCards) {
      savedCountEl.textContent = String(StorageService.getSavedVerseCards().length);
    }

    if (notifs.length === 0 && adminMsgs.length === 0) {
      listEl.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 36px 0; font-size: 13px;">받은 메세지가 없습니다.</div>';
      return;
    }

    let html = '';

    // 1. 운영자 공지사항 및 어린양의 메세지(1:1 쪽지)
    if (adminMsgs.length > 0) {
      adminMsgs.forEach(m => {
        const isRead = readIds.includes(String(m.id));
        const isUserMsg = m.target_type === 'USER';
        const isCheer = this.isCheerMessage(m);

        let badgeClass = isUserMsg ? 'badge-user' : 'badge-all';
        let badgeText = isUserMsg ? '💌 어린양의 메세지' : '📢 전체 공지';
        if (isCheer) {
          badgeClass = 'badge-cheer';
          badgeText = '🌿 사랑의 응원';
        }

        const cardClass = isUserMsg ? 'notif-type-user' : '';

        const dateStr = m.created_at ? new Date(m.created_at).toLocaleString('ko-KR', {
          month: 'numeric',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }) : '방금 전';

        html += `
          <div class="notif-item notif-admin-item ${cardClass} ${isRead ? 'read' : 'unread'}" data-msg-id="${m.id}" onclick="App.openMessageDetail('${m.id}')">
            <div class="notif-content" style="width: 100%;">
              <div class="notif-admin-header-row">
                <span class="notif-badge ${badgeClass}">${badgeText}</span>
                <div class="notif-header-meta">
                  <span class="notif-time">${dateStr}</span>
                  <span class="msg-unread-status" style="font-size: 11px; ${!isRead ? 'font-weight: 700; color: #E74C3C;' : 'color: #888;'}">
                    ${!isRead ? '● 읽지 않음' : '읽음 ✓'}
                  </span>
                </div>
              </div>
              <div class="notif-admin-title-row">
                <div class="notif-admin-title">${m.title || '(제목 없음)'}</div>
              </div>
              <div class="notif-admin-footer-row">
                <div class="notif-sender-info">
                  보낸이: <strong>${m.sender_name || '양떼목장'}</strong>
                </div>
                <div class="notif-card-actions">
                  <button type="button" class="btn-notif-quick-read" title="말씀 읽으러 가기" onclick="event.stopPropagation(); App.goToReadBible('${m.id}', false);">
                    <span>📖 말씀 읽기</span>
                  </button>
                  <button type="button" class="btn-notif-view" onclick="event.stopPropagation(); App.openMessageDetail('${m.id}');">
                    <span>보기</span> <span>➔</span>
                  </button>
                  <button type="button" class="btn-notif-delete-card" title="메세지 삭제" onclick="event.stopPropagation(); App.deleteAdminMessage('${m.id}');">
                    🗑️
                  </button>
                </div>
              </div>
            </div>
          </div>
        `;
      });
    }

    // 2. 유저 전용 알림 (친구들의 말씀 카드 선물 · 풀/응원 알림 & 기본 시스템 알림)
    if (notifs.length > 0) {
      html += notifs.map(n => {
        const isVerseGift = n.isVerseGift || this.isVerseGiftMessage(n);
        const isCheer = !isVerseGift && (n.isCheer || this.isCheerMessage(n));
        const badgeClass = isVerseGift ? 'badge-verse-gift' : (isCheer ? 'badge-cheer' : 'badge-all');
        const badgeText = isVerseGift ? '💌 말씀 선물' : (isCheer ? '🌿 사랑의 응원' : '🔔 시스템 알림');
        const senderText = n.sender || (isCheer || isVerseGift ? '양떼목장 친구' : '양떼목장 찰스');
        const cardClass = (isCheer || isVerseGift) ? 'notif-type-user' : '';
        const vg = isVerseGift ? this.parseVerseGiftPayload(n) : null;
        const quickReadAction = (vg && vg.bookId)
          ? `App.openVerseFromCard('${vg.bookId}', ${vg.chapter}, ${vg.verse});`
          : `App.goToReadBible('${n.id}', true);`;

        return `
        <div class="notif-item notif-admin-item ${cardClass} ${n.read ? 'read' : 'unread'}" onclick="App.openMessageDetail('${n.id}', true)">
          <div class="notif-content" style="width: 100%;">
            <div class="notif-admin-header-row">
              <span class="notif-badge ${badgeClass}">${badgeText}</span>
              <div class="notif-header-meta">
                <span class="notif-time">${n.time}</span>
                <span class="msg-unread-status" style="font-size: 11px; ${!n.read ? 'font-weight: 700; color: #E74C3C;' : 'color: #888;'}">
                  ${!n.read ? '● 읽지 않음' : '읽음 ✓'}
                </span>
              </div>
            </div>
            <div class="notif-admin-title-row">
              <div class="notif-admin-title">${n.title || (n.text || '').slice(0, 24)}</div>
            </div>
            <div class="notif-admin-footer-row">
              <div class="notif-sender-info">
                보낸이: <strong>${senderText}</strong>
              </div>
              <div class="notif-card-actions">
                <button type="button" class="btn-notif-quick-read" title="말씀 읽으러 가기" onclick="event.stopPropagation(); ${quickReadAction}">
                  <span>📖 ${isVerseGift ? '이 장 읽기' : '말씀 읽기'}</span>
                </button>
                <button type="button" class="btn-notif-view" onclick="event.stopPropagation(); App.openMessageDetail('${n.id}', true);">
                  <span>${isVerseGift ? '펼치기' : '보기'}</span> <span>➔</span>
                </button>
                <button type="button" class="btn-notif-delete-card" title="알림 삭제" onclick="event.stopPropagation(); App.deleteNotification('${n.id}');">
                  🗑️
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
      }).join('');
    }

    listEl.innerHTML = html;
  },

  markNotifRead(id) {
    const notifs = this.getNotifications();
    const updated = notifs.map(n => String(n.id) === String(id) ? { ...n, read: true } : n);
    this.saveNotificationsList(updated);
    this.renderNotifications();
    this.updateUnreadNotificationDot();

    // 저장된 말씀 카드 개수 뱃지 최신화
    const savedCountEl = document.getElementById('inbox-saved-cards-count');
    if (savedCountEl && typeof StorageService !== 'undefined' && StorageService.getSavedVerseCards) {
      savedCountEl.textContent = String(StorageService.getSavedVerseCards().length);
    }
  },

  showToast(message) {
    const existing = document.querySelector('.celebrate-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'celebrate-toast';
    toast.textContent = message;
    const container = document.getElementById('app-container') || document.body;
    if (container) {
      container.appendChild(toast);
    }

    setTimeout(() => {
      toast.remove();
    }, 1500);
  },

  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  },

  // ==================== 말씀 하이라이터 & 묵상 노트 제어 ====================
  updateBibleNotesSummary() {
    const summaryEl = document.getElementById('bible-notes-summary-text');
    if (!summaryEl) return;
    if (typeof BibleNotesService !== 'undefined') {
      const counts = BibleNotesService.getSummaryCounts();
      if (counts.total === 0) {
        summaryEl.textContent = '은혜받은 말씀을 기록해보세요 🌿';
      } else {
        summaryEl.textContent = `묵상 노트 ${counts.notes}개 · 하이라이트 ${counts.highlights}개`;
      }
    }
  },

  handleVerseClick(bookId, chapter, verse, element) {
    const ch = Number(chapter);
    const v = Number(verse);

    if (this.selectedVerse && this.selectedVerse.verse === v && this.selectedVerse.chapter === ch && this.selectedVerse.bookId === bookId) {
      // 이미 선택된 구절을 다시 탭하면 선택 해제
      this.hideVerseToolbar();
      return;
    }

    if (this.selectedVerse && this.selectedVerse.element) {
      this.selectedVerse.element.classList.remove('selected');
    }

    element.classList.add('selected');
    const book = BIBLE_BOOKS.find(b => b.id === bookId);
    const bookName = book ? book.name : bookId;
    const verseText = element.querySelector('.verse-text')?.textContent || '';

    this.selectedVerse = {
      bookId,
      chapter: ch,
      verse: v,
      bookName,
      verseText,
      element
    };

    // 툴바 표시
    const toolbar = document.getElementById('verse-action-toolbar');
    const refEl = document.getElementById('verse-toolbar-ref');
    if (toolbar && refEl) {
      refEl.textContent = `${bookName} ${ch}:${v}`;
      toolbar.style.display = 'block';
    }
  },

  hideVerseToolbar() {
    if (this.selectedVerse && this.selectedVerse.element) {
      this.selectedVerse.element.classList.remove('selected');
    }
    this.selectedVerse = null;
    const toolbar = document.getElementById('verse-action-toolbar');
    if (toolbar) {
      toolbar.style.display = 'none';
    }
  },

  async applyHighlightColor(color) {
    if (!this.selectedVerse) return;
    const { bookId, chapter, verse, verseText, bookName, element } = this.selectedVerse;

    if (typeof BibleNotesService !== 'undefined') {
      await BibleNotesService.setHighlight(bookId, chapter, verse, color, verseText, bookName);
    }

    // DOM 업데이트
    if (element) {
      element.classList.remove(
        'highlight-yellow', 'highlight-green', 'highlight-blue', 'highlight-pink', 'highlight-purple'
      );
      element.classList.add('highlighted', `highlight-${color}`);
    }

    if (typeof RetroAudio !== 'undefined') RetroAudio.click();
    this.showToast(`✨ ${verse}절에 형광펜을 남겼어요!`);
    this.updateBibleNotesSummary();
  },

  async eraseHighlight() {
    if (!this.selectedVerse) return;
    const { bookId, chapter, verse, element } = this.selectedVerse;

    let res = null;
    if (typeof BibleNotesService !== 'undefined') {
      res = await BibleNotesService.removeHighlight(bookId, chapter, verse);
    }

    // DOM 업데이트
    if (element) {
      element.classList.remove(
        'highlighted', 'highlight-yellow', 'highlight-green', 'highlight-blue', 'highlight-pink', 'highlight-purple'
      );
      // 만약 묵상 노트도 삭제되었다면(res === null), 뱃지 제거
      if (!res) {
        const badge = element.querySelector('.verse-note-badge');
        if (badge) badge.remove();
      }
    }

    if (typeof RetroAudio !== 'undefined') RetroAudio.click();
    this.showToast('하이라이트를 지웠어요.');
    this.updateBibleNotesSummary();
  },

  copySelectedVerse() {
    if (!this.selectedVerse) return;
    const { chapter, verse, verseText, bookName } = this.selectedVerse;
    const copyString = `[${bookName} ${chapter}:${verse}] ${verseText}`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(copyString).then(() => {
        if (typeof RetroAudio !== 'undefined') RetroAudio.click();
        this.showToast('말씀 구절이 복사되었습니다 📋');
      }).catch(() => {
        this.fallbackCopyText(copyString);
      });
    } else {
      this.fallbackCopyText(copyString);
    }
  },

  fallbackCopyText(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      if (typeof RetroAudio !== 'undefined') RetroAudio.click();
      this.showToast('말씀 구절이 복사되었습니다 📋');
    } catch (e) {
      this.showToast('복사에 실패했습니다.');
    }
    document.body.removeChild(ta);
  },

  // ==================== 묵상 노트 작성/편집 모달 ====================
  openVerseNoteModal(bookId, chapter, verse, encodedVerseText = '') {
    const ch = Number(chapter);
    const v = Number(verse);
    const book = BIBLE_BOOKS.find(b => b.id === bookId);
    const bookName = book ? book.name : bookId;

    let verseText = '';
    if (encodedVerseText) {
      try { verseText = decodeURIComponent(encodedVerseText); } catch (e) { verseText = encodedVerseText; }
    }
    if (!verseText && this.selectedVerse && this.selectedVerse.verse === v) {
      verseText = this.selectedVerse.verseText;
    }
    if (!verseText && typeof BibleNotesService !== 'undefined') {
      const hl = BibleNotesService.getHighlight(bookId, ch, v);
      if (hl && hl.verse_text) verseText = hl.verse_text;
    }

    // 기존 데이터 확인
    let existingNote = '';
    let currentColor = 'yellow';
    if (typeof BibleNotesService !== 'undefined') {
      const hl = BibleNotesService.getHighlight(bookId, ch, v);
      if (hl) {
        if (hl.note) existingNote = hl.note;
        if (hl.color && hl.color !== 'none') currentColor = hl.color;
      }
    }

    this.editingNoteTarget = {
      bookId,
      chapter: ch,
      verse: v,
      bookName,
      verseText,
      color: currentColor,
      note: existingNote
    };

    // 모달 DOM 채우기
    const modal = document.getElementById('bible-note-modal');
    const refEl = document.getElementById('note-modal-verse-ref');
    const textEl = document.getElementById('note-modal-verse-text');
    const textarea = document.getElementById('note-modal-textarea');
    const deleteBtn = document.getElementById('btn-delete-note');

    if (refEl) refEl.textContent = `${bookName} ${ch}장 ${v}절`;
    if (textEl) textEl.textContent = verseText || '(구절 본문)';
    if (textarea) textarea.value = existingNote;
    if (deleteBtn) {
      deleteBtn.style.display = existingNote ? 'block' : 'none';
    }

    // 색상 옵션 활성화
    const colorPills = document.querySelectorAll('#note-modal-color-options .color-pill');
    colorPills.forEach(pill => {
      pill.classList.toggle('active', pill.dataset.color === currentColor);
    });

    if (modal) modal.style.display = 'flex';
  },

  closeVerseNoteModal() {
    const modal = document.getElementById('bible-note-modal');
    if (modal) modal.style.display = 'none';
    this.editingNoteTarget = null;
  },

  async handleSaveVerseNote() {
    if (!this.editingNoteTarget) return;
    const { bookId, chapter, verse, bookName, verseText } = this.editingNoteTarget;
    const textarea = document.getElementById('note-modal-textarea');
    const noteText = textarea ? textarea.value.trim() : '';

    const activePill = document.querySelector('#note-modal-color-options .color-pill.active');
    const color = activePill ? activePill.dataset.color : (this.editingNoteTarget.color || 'yellow');

    if (typeof BibleNotesService !== 'undefined') {
      await BibleNotesService.saveNote(bookId, chapter, verse, noteText, verseText, bookName, color);
    }

    // 리더 화면이 현재 열려 있다면 해당 절 DOM 갱신
    const container = document.getElementById('reader-verses-container');
    if (container && this.currentReadingBookId === bookId && this.currentReadingChapter === chapter) {
      const verseEl = container.querySelector(`[data-verse="${verse}"]`);
      if (verseEl) {
        verseEl.classList.remove('highlight-yellow', 'highlight-green', 'highlight-blue', 'highlight-pink', 'highlight-purple');
        verseEl.classList.add('highlighted', `highlight-${color}`);

        let badge = verseEl.querySelector('.verse-note-badge');
        if (noteText) {
          if (!badge) {
            badge = document.createElement('button');
            badge.className = 'verse-note-badge';
            badge.type = 'button';
            badge.title = '묵상 노트 보기';
            badge.textContent = '📝';
            badge.onclick = (e) => {
              e.stopPropagation();
              App.openVerseNoteModal(bookId, chapter, verse);
            };
            const numWrap = verseEl.querySelector('.verse-num');
            if (numWrap) numWrap.appendChild(badge);
          }
        } else if (badge) {
          badge.remove();
        }
      }
    }

    this.closeVerseNoteModal();
    if (typeof RetroAudio !== 'undefined') RetroAudio.success();
    this.showToast('📝 말씀 묵상 노트를 저장했어요!');
    this.updateBibleNotesSummary();

    // 만약 허브 모달이 열려 있다면 목록 리렌더링
    const hubModal = document.getElementById('bible-notes-hub-modal');
    if (hubModal && hubModal.style.display !== 'none') {
      this.renderNotesHubList();
    }
  },

  async handleDeleteVerseNote() {
    if (!this.editingNoteTarget) return;
    if (!confirm('이 말씀 묵상 노트를 삭제하시겠습니까?')) return;

    const { bookId, chapter, verse } = this.editingNoteTarget;

    if (typeof BibleNotesService !== 'undefined') {
      await BibleNotesService.deleteNote(bookId, chapter, verse);
    }

    // 리더 화면 내 뱃지 제거
    const container = document.getElementById('reader-verses-container');
    if (container && this.currentReadingBookId === bookId && this.currentReadingChapter === chapter) {
      const verseEl = container.querySelector(`[data-verse="${verse}"]`);
      if (verseEl) {
        const badge = verseEl.querySelector('.verse-note-badge');
        if (badge) badge.remove();
      }
    }

    this.closeVerseNoteModal();
    this.showToast('묵상 노트를 삭제했습니다.');
    this.updateBibleNotesSummary();

    const hubModal = document.getElementById('bible-notes-hub-modal');
    if (hubModal && hubModal.style.display !== 'none') {
      this.renderNotesHubList();
    }
  },

  // ==================== 내 말씀 노트 & 하이라이터 모음 허브 ====================
  openNotesHubModal() {
    const modal = document.getElementById('bible-notes-hub-modal');
    if (!modal) return;
    modal.style.display = 'flex';
    this.renderNotesHubList();
  },

  closeNotesHubModal() {
    const modal = document.getElementById('bible-notes-hub-modal');
    if (modal) modal.style.display = 'none';
  },

  setNotesHubFilter(filter) {
    this.notesHubFilter = filter;
    const chips = document.querySelectorAll('#notes-hub-filters .hub-filter-chip');
    chips.forEach(c => {
      c.classList.toggle('active', c.dataset.filter === filter);
    });
    this.renderNotesHubList();
  },

  renderNotesHubList() {
    const listEl = document.getElementById('notes-hub-list');
    if (!listEl) return;

    if (typeof BibleNotesService === 'undefined') {
      listEl.innerHTML = `<div class="notes-hub-empty">서비스를 불러오는 중입니다...</div>`;
      return;
    }

    const searchInput = document.getElementById('notes-hub-search');
    const keyword = searchInput ? searchInput.value.trim() : '';
    const filter = this.notesHubFilter || 'all';

    const color = (filter === 'all' || filter === 'notes') ? 'all' : filter;
    const onlyNotes = (filter === 'notes');

    const items = BibleNotesService.getAllHighlights({
      color,
      onlyNotes,
      keyword
    });

    if (items.length === 0) {
      listEl.innerHTML = `
        <div class="notes-hub-empty">
          <div class="notes-hub-empty-icon">🐑📖</div>
          <div class="notes-hub-empty-title">기록된 말씀 노트가 없습니다</div>
          <div class="notes-hub-empty-desc">
            성경 본문에서 은혜받은 구절을 터치하여<br>
            형광펜을 칠하거나 묵상 노트를 남겨보세요!
          </div>
        </div>
      `;
      return;
    }

    let html = '';
    items.forEach(item => {
      const colorClass = `color-${item.color || 'none'}`;
      const colorNameMap = {
        yellow: '🟡 골드',
        green: '🟢 에덴',
        blue: '🔵 은혜',
        pink: '🌸 사랑',
        purple: '🟣 진리',
        none: '⚪ 메모'
      };
      const colorLabel = colorNameMap[item.color] || '형광펜';

      const memoHtml = item.note && item.note.trim().length > 0
        ? `<div class="note-hub-card-memo"><span>📝</span> <span>${this.escapeHtml(item.note)}</span></div>`
        : '';

      const dateStr = item.updated_at ? item.updated_at.split('T')[0] : '';

      html += `
        <div class="note-hub-card ${colorClass}">
          <div class="note-hub-card-header">
            <div class="note-hub-card-ref">
              <span>${item.book_name} ${item.chapter}장 ${item.verse}절</span>
              <span style="font-size: 11px; font-weight: 600; opacity: 0.8;">[${colorLabel}]</span>
            </div>
            <div class="note-hub-card-date">${dateStr}</div>
          </div>

          <div class="note-hub-card-verse">"${this.escapeHtml(item.verse_text)}"</div>

          ${memoHtml}

          <div class="note-hub-card-actions">
            <button type="button" class="btn-hub-action primary" onclick="App.goToVerse('${item.book_id}', ${item.chapter}, ${item.verse})">
              📖 말씀으로 이동
            </button>
            <button type="button" class="btn-hub-action" onclick="App.openVerseNoteModal('${item.book_id}', ${item.chapter}, ${item.verse}, \`${encodeURIComponent(item.verse_text)}\`)">
              ✏️ 메모
            </button>
            <button type="button" class="btn-hub-action danger" onclick="App.deleteHighlightFromHub('${item.book_id}', ${item.chapter}, ${item.verse})" title="삭제">
              🗑️
            </button>
          </div>
        </div>
      `;
    });

    listEl.innerHTML = html;
  },

  async deleteHighlightFromHub(bookId, chapter, verse) {
    if (!confirm('이 말씀 하이라이트와 노트를 삭제하시겠습니까?')) return;
    if (typeof BibleNotesService !== 'undefined') {
      await BibleNotesService.removeHighlight(bookId, chapter, verse);
      await BibleNotesService.deleteNote(bookId, chapter, verse);
    }
    this.showToast('삭제되었습니다.');
    this.updateBibleNotesSummary();
    this.renderNotesHubList();
  },

  async goToVerse(bookId, chapter, verse) {
    this.closeNotesHubModal();
    await this.openReader(bookId, chapter);

    // 구절로 부드럽게 스크롤 & 플래시 강조
    setTimeout(() => {
      const container = document.getElementById('reader-verses-container');
      if (container) {
        const verseEl = container.querySelector(`[data-verse="${verse}"]`);
        if (verseEl) {
          verseEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          verseEl.classList.add('verse-flash');
          setTimeout(() => {
            verseEl.classList.remove('verse-flash');
          }, 1800);
        }
      }
    }, 200);
  },

  // ==================== 신규 회원가입 3페이지 온보딩 안내 ====================
  _onboardingPage: 0,

  openOnboardingModal(isEventPeriod = false) {
    const overlay = document.getElementById('onboarding-modal-overlay');
    if (!overlay) return;
    this._onboardingPage = 0;
    const eventBadge = document.getElementById('onboarding-event-badge');
    if (eventBadge) {
      eventBadge.style.display = isEventPeriod ? 'block' : 'none';
    }
    this.renderOnboardingPage();
    overlay.style.display = 'flex';
  },

  renderOnboardingPage() {
    const pages = document.querySelectorAll('#onboarding-modal-overlay .onboarding-page');
    const dots = document.querySelectorAll('#onboarding-dots .onboarding-dot');
    const prevBtn = document.getElementById('btn-onboarding-prev');
    const nextBtn = document.getElementById('btn-onboarding-next');

    pages.forEach((p, idx) => {
      p.style.display = (idx === this._onboardingPage) ? 'block' : 'none';
    });

    dots.forEach((d, idx) => {
      if (idx === this._onboardingPage) {
        d.style.width = '24px';
        d.style.background = '#4ade80';
      } else {
        d.style.width = '8px';
        d.style.background = '#e2e8f0';
      }
    });

    if (prevBtn) {
      prevBtn.style.display = (this._onboardingPage > 0) ? 'block' : 'none';
    }
    if (nextBtn) {
      nextBtn.textContent = (this._onboardingPage === 2) ? '🐑 시작하기' : '다음';
    }
  },

  prevOnboardingPage() {
    if (this._onboardingPage > 0) {
      this._onboardingPage--;
      if (typeof RetroAudio !== 'undefined') RetroAudio.click();
      this.renderOnboardingPage();
    }
  },

  nextOnboardingPage() {
    if (typeof RetroAudio !== 'undefined') RetroAudio.click();
    if (this._onboardingPage < 2) {
      this._onboardingPage++;
      this.renderOnboardingPage();
    } else {
      this.closeOnboardingModal();
    }
  },

  closeOnboardingModal() {
    const overlay = document.getElementById('onboarding-modal-overlay');
    if (overlay) overlay.style.display = 'none';
    setTimeout(() => {
      if (this.checkAndShowPushPromptModal) {
        this.checkAndShowPushPromptModal();
      }
    }, 300);
  },

  // ==================== 💌 서로 말씀 보내기 (말씀 카드 선물 · 7종 편지지 · 보관함 · 답장) ====================
  RECOMMENDED_VERSES: [
    { bookId: 'PSA', bookName: '시편', chapter: 23, verse: 1, text: '여호와는 나의 목자시니 내게 부족함이 없으리로다' },
    { bookId: 'PHP', bookName: '빌립보서', chapter: 4, verse: 13, text: '내게 능력 주시는 자 안에서 내가 모든 것을 할 수 있느니라' },
    { bookId: 'ISA', bookName: '이사야', chapter: 41, verse: 10, text: '두려워하지 말라 내가 너와 함께 함이라 놀라지 말라 나는 네 하나님이 됨이라 내가 너를 굳세게 하리라 참으로 너를 도와 주리라 참으로 나의 의로운 오른손으로 너를 붙들리라' },
    { bookId: 'JER', bookName: '예레미야', chapter: 29, verse: 11, text: '여호와의 말씀이니라 너희를 향한 나의 생각을 내가 아나니 평안이요 재앙이 아니니라 너희에게 미래와 희망을 주는 것이니라' },
    { bookId: 'MAT', bookName: '마태복음', chapter: 11, verse: 28, text: '수고하고 무거운 짐 진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라' },
    { bookId: 'ROM', bookName: '로마서', chapter: 8, verse: 28, text: '우리가 알거니와 하나님을 사랑하는 자 곧 그의 뜻대로 부르심을 입은 자들에게는 모든 것이 합력하여 선을 이루느니라' },
    { bookId: 'JOS', bookName: '여호수아', chapter: 1, verse: 9, text: '내가 네게 명령한 것이 아니냐 강하고 담대하라 두려워하지 말며 놀라지 말라 네가 어디로 가든지 네 하나님 여호와가 너와 함께 하느니라 하시니라' },
    { bookId: 'PRO', bookName: '잠언', chapter: 3, verse: 5, text: '너는 마음을 다하여 여호와를 신뢰하고 네 명철을 의지하지 말라' },
    { bookId: 'JHN', bookName: '요한복음', chapter: 3, verse: 16, text: '하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 그를 믿는 자마다 멸망하지 않고 영생을 얻게 하려 하심이라' },
    { bookId: 'PSA', bookName: '시편', chapter: 119, verse: 105, text: '주의 말씀은 내 발에 등이요 내 길에 빛이니이다' },
    { bookId: 'PHP', bookName: '빌립보서', chapter: 4, verse: 7, text: '그리하면 모든 지각에 뛰어난 하나님의 평강이 그리스도 예수 안에서 너희 마음과 생각을 지키시리라' },
    { bookId: 'ROM', bookName: '로마서', chapter: 15, verse: 13, text: '소망의 하나님이 모든 기쁨과 평강을 믿음 안에서 너희에게 충만하게 하사 성령의 능력으로 소망이 넘치게 하시기를 원하노라' }
  ],

  _sendVerseState: null,
  _lastVerseSendTimes: {},

  _escapeHtmlSafe(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  async openSendVerseModal(opts = {}) {
    if (typeof RetroAudio !== 'undefined') RetroAudio.click();

    // 친구 상세 모달 / 메세지 상세 모달이 열려 있으면 닫기
    const friendModal = document.getElementById('friend-detail-modal');
    if (friendModal) friendModal.style.display = 'none';
    const msgDetailModal = document.getElementById('message-detail-modal-overlay');
    if (msgDetailModal) msgDetailModal.style.display = 'none';

    const overlay = document.getElementById('send-verse-modal-overlay');
    if (!overlay) return;

    // 초기 상태 세팅
    let initialVerse = null;
    if (opts.verse && opts.verse.bookId) {
      const bObj = (typeof BIBLE_BOOKS !== 'undefined') ? BIBLE_BOOKS.find(b => b.id === opts.verse.bookId) : null;
      initialVerse = {
        bookId: opts.verse.bookId,
        bookName: opts.verse.bookName || (bObj ? bObj.name : opts.verse.bookId),
        chapter: Number(opts.verse.chapter) || 1,
        verse: Number(opts.verse.verse) || 1,
        text: opts.verse.text || opts.verse.verseText || ''
      };
    }

    this._sendVerseState = {
      recipientId: opts.recipientId ? String(opts.recipientId) : null,
      recipientName: opts.recipientName ? String(opts.recipientName) : null,
      verse: initialVerse,
      theme: 'default',
      note: '',
      pickerMode: initialVerse ? 'current' : 'recommended',
      loadedBookData: null
    };

    // UI 초기화
    const searchInput = document.getElementById('sv-friend-search');
    if (searchInput) searchInput.value = '';
    const noteInput = document.getElementById('sv-note-input');
    if (noteInput) noteInput.value = '';
    const noteCounter = document.getElementById('sv-note-counter');
    if (noteCounter) noteCounter.textContent = '0 / 120';

    const curTabBtn = document.getElementById('sv-tab-current');
    if (curTabBtn) curTabBtn.style.display = initialVerse ? 'inline-block' : 'none';

    // 보유 달란트 표기
    const balEl = document.getElementById('send-verse-talent-balance');
    const myTalents = (typeof TalentService !== 'undefined' && TalentService.getTalents) ? TalentService.getTalents() : 0;
    if (balEl) balEl.textContent = `🪙 ${myTalents} 달란트`;

    // 유저 목록 최신 로드
    if (typeof AuthService !== 'undefined' && AuthService.getAllUsers) {
      try { await AuthService.getAllUsers(); } catch (e) {}
    }

    this.renderSendVerseFriendList('');
    this.renderSendVerseThemes();

    // 하이라이트가 있고 리딩 중 선택한 구절이 없다면 하이라이트 탭을 기본으로 추천
    if (!initialVerse) {
      const myHighlights = this._getAllUserHighlightsList();
      this._sendVerseState.pickerMode = myHighlights.length > 0 ? 'highlights' : 'recommended';
      if (myHighlights.length > 0) {
        this._sendVerseState.verse = myHighlights[0];
      } else {
        this._sendVerseState.verse = { ...this.RECOMMENDED_VERSES[0] };
      }
    }

    this.switchVersePickerMode(this._sendVerseState.pickerMode);
    this.renderSendVersePreview();
    overlay.style.display = 'flex';
  },

  closeSendVerseModal() {
    const overlay = document.getElementById('send-verse-modal-overlay');
    if (overlay) overlay.style.display = 'none';
  },

  _getAllUserHighlightsList() {
    if (typeof BibleNotesService === 'undefined') return [];
    if (!BibleNotesService._cache && BibleNotesService._loadLocalData) {
      BibleNotesService._loadLocalData();
    }
    const cache = BibleNotesService._cache || {};
    return Object.values(cache)
      .filter(it => it && it.bookId && it.verse && (it.verseText || it.text))
      .sort((a, b) => new Date(b.updatedAt || b.updated_at || 0) - new Date(a.updatedAt || a.updated_at || 0))
      .slice(0, 30)
      .map(it => {
        const bObj = (typeof BIBLE_BOOKS !== 'undefined') ? BIBLE_BOOKS.find(b => b.id === it.bookId) : null;
        return {
          bookId: it.bookId,
          bookName: it.bookName || (bObj ? bObj.name : it.bookId),
          chapter: Number(it.chapter) || 1,
          verse: Number(it.verse) || 1,
          text: it.verseText || it.text || ''
        };
      });
  },

  renderSendVerseFriendList(query = '') {
    const wrap = document.getElementById('sv-friend-chips');
    const pill = document.getElementById('sv-selected-recipient-pill');
    if (!wrap || !this._sendVerseState) return;

    const currentUser = (typeof AuthService !== 'undefined') ? AuthService.getCurrentUser() : null;
    const myId = currentUser ? String(currentUser.id).toLowerCase() : '';
    const users = (typeof AuthService !== 'undefined' && AuthService.getAllUsersLocal) ? AuthService.getAllUsersLocal() : [];
    const starred = (typeof StorageService !== 'undefined' && StorageService.getPastureStarredFriends) ? StorageService.getPastureStarredFriends() : [];
    const q = String(query || '').trim().toLowerCase();

    const filtered = users
      .filter(u => u && String(u.id).toLowerCase() !== myId)
      .filter(u => {
        if (!q) return true;
        return String(u.nickname || '').toLowerCase().includes(q)
          || String(u.name || '').toLowerCase().includes(q)
          || String(u.cell || '').toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const aStar = starred.includes(String(a.id)) ? 1 : 0;
        const bStar = starred.includes(String(b.id)) ? 1 : 0;
        if (aStar !== bStar) return bStar - aStar;
        return String(a.nickname || a.name || '').localeCompare(String(b.nickname || b.name || ''), 'ko');
      });

    if (pill) {
      pill.textContent = this._sendVerseState.recipientName ? `To. ${this._sendVerseState.recipientName}` : '선택해 주세요';
    }

    if (filtered.length === 0) {
      wrap.innerHTML = `<div style="font-size: 12px; color: var(--text-muted); padding: 6px 2px;">검색된 지체가 없습니다.</div>`;
      return;
    }

    const selId = String(this._sendVerseState.recipientId || '').toLowerCase();
    wrap.innerHTML = filtered.map(u => {
      const displayName = u.nickname || u.name || u.id;
      const isStar = starred.includes(String(u.id));
      const isSel = String(u.id).toLowerCase() === selId;
      const safeId = this._escapeHtmlSafe(u.id);
      const safeName = this._escapeHtmlSafe(displayName);
      return `
        <button type="button" class="sv-friend-chip ${isSel ? 'active' : ''}"
          onclick="App.selectSendVerseRecipient('${safeId}', '${safeName}')">
          ${isStar ? '⭐ ' : ''}${safeName}${u.cell ? ` <span style="opacity:0.7;font-size:10.5px;">(${this._escapeHtmlSafe(u.cell)})</span>` : ''}
        </button>
      `;
    }).join('');
  },

  selectSendVerseRecipient(userId, userName) {
    if (!this._sendVerseState) return;
    if (typeof RetroAudio !== 'undefined') RetroAudio.click();
    this._sendVerseState.recipientId = String(userId);
    this._sendVerseState.recipientName = String(userName);
    const searchInput = document.getElementById('sv-friend-search');
    this.renderSendVerseFriendList(searchInput ? searchInput.value : '');
    this.renderSendVersePreview();
  },

  switchVersePickerMode(mode) {
    if (!this._sendVerseState) return;
    this._sendVerseState.pickerMode = mode;

    document.querySelectorAll('#sv-picker-tabs .sv-picker-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    ['current', 'highlights', 'recommended', 'browse'].forEach(m => {
      const el = document.getElementById(`sv-picker-${m}`);
      if (el) el.style.display = (m === mode) ? 'block' : 'none';
    });

    if (mode === 'current') {
      const box = document.getElementById('sv-current-verse-box');
      const v = this._sendVerseState.verse;
      if (box && v) {
        box.innerHTML = `<strong>${this._escapeHtmlSafe(v.bookName)} ${v.chapter}:${v.verse}</strong><br>${this._escapeHtmlSafe(v.text)}`;
      }
    } else if (mode === 'highlights') {
      this.renderSendVerseHighlights();
    } else if (mode === 'recommended') {
      this.renderSendVerseRecommended();
    } else if (mode === 'browse') {
      this.initSendVerseBrowser();
    }
  },

  renderSendVerseHighlights() {
    const listEl = document.getElementById('sv-highlights-list');
    if (!listEl || !this._sendVerseState) return;
    const items = this._getAllUserHighlightsList();
    if (items.length === 0) {
      listEl.innerHTML = `<div style="font-size:12px;color:var(--text-muted);text-align:center;padding:16px 8px;">아직 형광펜이나 노트로 저장한 말씀이 없어요.<br><strong>🎲 추천 말씀</strong>이나 <strong>📖 성경 직접 선택</strong>을 이용해 보세요!</div>`;
      return;
    }
    const cur = this._sendVerseState.verse;
    listEl.innerHTML = items.map((v, idx) => {
      const active = cur && cur.bookId === v.bookId && Number(cur.chapter) === v.chapter && Number(cur.verse) === v.verse;
      return `
        <button type="button" class="sv-verse-option ${active ? 'active' : ''}" onclick="App.pickVerseFromHighlight(${idx})">
          <div class="sv-verse-option-ref">${this._escapeHtmlSafe(v.bookName)} ${v.chapter}:${v.verse}</div>
          <div class="sv-verse-option-text">${this._escapeHtmlSafe(v.text)}</div>
        </button>
      `;
    }).join('');
  },

  pickVerseFromHighlight(idx) {
    const items = this._getAllUserHighlightsList();
    if (items[idx]) {
      this._sendVerseState.verse = { ...items[idx] };
      this.renderSendVerseHighlights();
      this.renderSendVersePreview();
    }
  },

  renderSendVerseRecommended() {
    const listEl = document.getElementById('sv-recommended-list');
    if (!listEl || !this._sendVerseState) return;
    const cur = this._sendVerseState.verse;
    listEl.innerHTML = this.RECOMMENDED_VERSES.map((v, idx) => {
      const active = cur && cur.bookId === v.bookId && Number(cur.chapter) === v.chapter && Number(cur.verse) === v.verse;
      return `
        <button type="button" class="sv-verse-option ${active ? 'active' : ''}" onclick="App.pickVerseFromRecommended(${idx})">
          <div class="sv-verse-option-ref">${this._escapeHtmlSafe(v.bookName)} ${v.chapter}:${v.verse}</div>
          <div class="sv-verse-option-text">${this._escapeHtmlSafe(v.text)}</div>
        </button>
      `;
    }).join('');
  },

  pickVerseFromRecommended(idx) {
    const v = this.RECOMMENDED_VERSES[idx];
    if (v) {
      this._sendVerseState.verse = { ...v };
      this.renderSendVerseRecommended();
      this.renderSendVersePreview();
    }
  },

  async initSendVerseBrowser() {
    const bookSel = document.getElementById('sv-browse-book');
    if (!bookSel || typeof BIBLE_BOOKS === 'undefined') return;
    if (bookSel.options.length === 0) {
      const otBooks = BIBLE_BOOKS.filter(b => b.testament === 'OT');
      const ntBooks = BIBLE_BOOKS.filter(b => b.testament === 'NT');
      bookSel.innerHTML = `
        <optgroup label="── 구약 성경 (39권) ──">
          ${otBooks.map(b => `<option value="${b.id}">${b.name}</option>`).join('')}
        </optgroup>
        <optgroup label="── 신약 성경 (27권) ──">
          ${ntBooks.map(b => `<option value="${b.id}">${b.name}</option>`).join('')}
        </optgroup>
      `;
      const defaultBook = (this._sendVerseState && this._sendVerseState.verse && this._sendVerseState.verse.bookId) || 'PSA';
      bookSel.value = defaultBook;
    }
    await this.onSendVerseBookChange(bookSel.value);
  },

  async onSendVerseBookChange(bookId) {
    const chapSel = document.getElementById('sv-browse-chapter');
    const previewEl = document.getElementById('sv-browse-preview-text');
    const book = (typeof BIBLE_BOOKS !== 'undefined') ? BIBLE_BOOKS.find(b => b.id === bookId) : null;
    if (!book || !chapSel) return;

    let opts = '';
    for (let c = 1; c <= book.chapters; c++) {
      opts += `<option value="${c}">${c}장</option>`;
    }
    chapSel.innerHTML = opts;
    if (this._sendVerseState && this._sendVerseState.verse && this._sendVerseState.verse.bookId === bookId) {
      chapSel.value = String(this._sendVerseState.verse.chapter || 1);
    }

    if (previewEl) previewEl.textContent = `${book.name} 말씀을 불러오는 중...`;
    try {
      this._sendVerseState.loadedBookData = await BibleTextService.loadBookData(bookId);
      this.onSendVerseChapterChange();
    } catch (e) {
      if (previewEl) previewEl.textContent = '말씀 데이터를 불러오지 못했습니다.';
    }
  },

  onSendVerseChapterChange() {
    const bookSel = document.getElementById('sv-browse-book');
    const chapSel = document.getElementById('sv-browse-chapter');
    const verseSel = document.getElementById('sv-browse-verse');
    const previewEl = document.getElementById('sv-browse-preview-text');
    if (!bookSel || !chapSel || !verseSel || !this._sendVerseState) return;

    const bookData = this._sendVerseState.loadedBookData;
    const chNum = Number(chapSel.value) || 1;
    let verses = [];

    if (bookData && Array.isArray(bookData.chapters)) {
      const chObj = bookData.chapters.find(c => Number(c.chapter) === chNum) || bookData.chapters[chNum - 1];
      if (chObj && Array.isArray(chObj.verses)) verses = chObj.verses;
    } else if (bookData && bookData[chNum]) {
      verses = Object.entries(bookData[chNum]).map(([v, text]) => ({ verse: Number(v), text }));
    }

    if (verses.length === 0) {
      verseSel.innerHTML = '<option value="1">1절</option>';
      if (previewEl) previewEl.textContent = '해당 장의 구절을 찾을 수 없습니다.';
      return;
    }

    verseSel.innerHTML = verses.map(v => `<option value="${v.verse}">${v.verse}절</option>`).join('');
    if (this._sendVerseState.verse && this._sendVerseState.verse.bookId === bookSel.value && Number(this._sendVerseState.verse.chapter) === chNum) {
      const hasV = verses.some(v => Number(v.verse) === Number(this._sendVerseState.verse.verse));
      if (hasV) verseSel.value = String(this._sendVerseState.verse.verse);
    }
    this._sendVerseState.loadedChapterVerses = verses;
    this.onSendVerseVerseChange();
  },

  onSendVerseVerseChange() {
    const bookSel = document.getElementById('sv-browse-book');
    const chapSel = document.getElementById('sv-browse-chapter');
    const verseSel = document.getElementById('sv-browse-verse');
    const previewEl = document.getElementById('sv-browse-preview-text');
    if (!bookSel || !chapSel || !verseSel || !this._sendVerseState) return;

    const book = (typeof BIBLE_BOOKS !== 'undefined') ? BIBLE_BOOKS.find(b => b.id === bookSel.value) : null;
    const chNum = Number(chapSel.value) || 1;
    const vNum = Number(verseSel.value) || 1;
    const list = this._sendVerseState.loadedChapterVerses || [];
    const found = list.find(v => Number(v.verse) === vNum) || list[0];
    if (!found || !book) return;

    this._sendVerseState.verse = {
      bookId: book.id,
      bookName: book.name,
      chapter: chNum,
      verse: Number(found.verse),
      text: found.text || ''
    };
    if (previewEl) {
      previewEl.innerHTML = `<strong>${this._escapeHtmlSafe(book.name)} ${chNum}:${found.verse}</strong> ${this._escapeHtmlSafe(found.text)}`;
    }
    this.renderSendVersePreview();
  },

  renderSendVerseThemes() {
    const section = document.getElementById('sv-theme-section');
    const grid = document.getElementById('sv-theme-grid');
    if (!grid || !this._sendVerseState || typeof VERSE_CARD_THEMES === 'undefined') return;

    // 메인 앱에서는 released !== false인 테마만 노출 (유료 6종은 아이템 연구소에서만 검수)
    const releasedThemes = Object.values(VERSE_CARD_THEMES).filter(t => t && t.released !== false);
    if (section) {
      section.style.display = releasedThemes.length > 1 ? 'flex' : 'none';
    }
    if (!releasedThemes.some(t => t.id === this._sendVerseState.theme)) {
      this._sendVerseState.theme = 'default';
    }

    const curTheme = this._sendVerseState.theme || 'default';
    grid.innerHTML = releasedThemes.map(t => {
      const isSel = curTheme === t.id;
      const isSpecial = t.tier === 'special';
      const costClass = t.cost === 0 ? 'free' : (isSpecial ? 'special' : 'paid');
      const costLabel = t.cost === 0 ? '무료' : `🪙 ${t.cost} 달란트`;
      return `
        <button type="button" class="sv-theme-btn ${isSel ? 'active' : ''} ${isSpecial ? 'special' : ''}"
          onclick="App.selectSendVerseTheme('${t.id}')" title="${this._escapeHtmlSafe(t.desc)}">
          <span class="sv-theme-left">
            <span>${t.icon}</span>
            <span class="sv-theme-name">${this._escapeHtmlSafe(t.name)}</span>
          </span>
          <span class="sv-theme-cost ${costClass}">${costLabel}</span>
        </button>
      `;
    }).join('');
  },

  selectSendVerseTheme(themeId) {
    if (!this._sendVerseState) return;
    if (typeof RetroAudio !== 'undefined') RetroAudio.click();
    this._sendVerseState.theme = themeId;
    this.renderSendVerseThemes();
    this.renderSendVersePreview();
  },

  onSendVerseNoteInput() {
    if (!this._sendVerseState) return;
    const ta = document.getElementById('sv-note-input');
    const counter = document.getElementById('sv-note-counter');
    const val = ta ? ta.value : '';
    this._sendVerseState.note = val;
    if (counter) counter.textContent = `${val.length} / 120`;
    this.renderSendVersePreview();
  },

  // 💌 7종 레트로 픽셀 도트 말씀 편지지 HTML 생성 (charles-pixel.js 공용 렌더러 연동)
  buildVerseCardHtml(card) {
    if (typeof buildPixelVerseCardHtml === 'function') {
      return buildPixelVerseCardHtml(card);
    }
    return '';
  },

  renderSendVersePreview() {
    const previewWrap = document.getElementById('sv-live-card-preview');
    const versePill = document.getElementById('sv-selected-verse-pill');
    const submitBtn = document.getElementById('btn-submit-send-verse');
    if (!this._sendVerseState) return;

    const currentUser = (typeof AuthService !== 'undefined') ? AuthService.getCurrentUser() : null;
    const senderName = (currentUser && (currentUser.nickname || currentUser.name)) || '나';
    const v = this._sendVerseState.verse;
    const theme = (typeof TalentService !== 'undefined' && TalentService.getVerseCardTheme)
      ? TalentService.getVerseCardTheme(this._sendVerseState.theme)
      : { id: 'default', cost: 0, name: '기본 편지지' };

    if (versePill) {
      versePill.textContent = v ? `${v.bookName} ${v.chapter}:${v.verse}` : '말씀 미선택';
    }

    if (previewWrap) {
      if (v) {
        previewWrap.innerHTML = this.buildVerseCardHtml({
          bookName: v.bookName,
          chapter: v.chapter,
          verse: v.verse,
          verseText: v.text,
          note: this._sendVerseState.note,
          theme: this._sendVerseState.theme,
          senderName,
          createdAt: new Date().toISOString()
        });
      } else {
        previewWrap.innerHTML = `<div style="text-align:center;color:var(--text-muted);font-size:12px;padding:18px;">보낼 말씀을 선택하면 미리보기가 나타납니다.</div>`;
      }
    }

    if (submitBtn) {
      submitBtn.disabled = !this._sendVerseState.recipientId || !v;
      if (!this._sendVerseState.recipientId) {
        submitBtn.textContent = '받는 지체를 선택해 주세요';
      } else if (theme.cost > 0) {
        submitBtn.textContent = `💌 말씀카드 보내기 (🪙 ${theme.cost} 달란트)`;
      } else {
        submitBtn.textContent = '💌 말씀카드 보내기';
      }
    }
  },

  async submitSendVerseCard() {
    if (!this._sendVerseState) return;
    const { recipientId, recipientName, verse, theme, note } = this._sendVerseState;
    if (!recipientId || !verse) {
      this.showToast('받는 지체와 보낼 말씀을 모두 선택해 주세요!');
      return;
    }

    const currentUser = (typeof AuthService !== 'undefined') ? AuthService.getCurrentUser() : null;
    const senderId = currentUser ? String(currentUser.id) : '';
    const senderName = (currentUser && (currentUser.nickname || currentUser.name)) || '친구';

    if (senderId && senderId.toLowerCase() === String(recipientId).toLowerCase()) {
      this.showToast('다른 양떼목장 지체에게 따뜻한 말씀을 선물해 보세요! 🐑💌');
      return;
    }

    // 5초 연속 발송 도배 방지
    const now = Date.now();
    const coolKey = String(recipientId).toLowerCase();
    if (this._lastVerseSendTimes[coolKey] && now - this._lastVerseSendTimes[coolKey] < 5000) {
      this.showToast('방금 말씀을 보냈어요! 잠시 후 다시 보낼 수 있어요 💌');
      return;
    }

    // 달란트 테마 1회 발송 결제 확인 및 차감
    let spentCost = 0;
    if (typeof TalentService !== 'undefined' && TalentService.payForVerseCardTheme) {
      const payRes = TalentService.payForVerseCardTheme(theme);
      if (!payRes.success) {
        this.showToast(payRes.error || '달란트가 부족해 이 편지지를 사용할 수 없어요!');
        return;
      }
      spentCost = payRes.cost || 0;
    }

    this._lastVerseSendTimes[coolKey] = now;
    if (typeof RetroAudio !== 'undefined') RetroAudio.click();

    const refLabel = `${verse.bookName} ${verse.chapter}:${verse.verse}`;
    const cardPayload = {
      bookId: verse.bookId,
      bookName: verse.bookName,
      chapter: Number(verse.chapter) || 1,
      verse: Number(verse.verse) || 1,
      verseText: verse.text || '',
      note: String(note || '').trim().slice(0, 120),
      theme: theme || 'default',
      senderId,
      senderName,
      createdAt: new Date().toISOString()
    };

    const msgTitle = `💌 ${senderName}님이 ${refLabel} 말씀을 보냈어요!`;
    const encodedContent = '[VERSE_CARD_V1]' + JSON.stringify(cardPayload);

    // 1) Supabase admin_messages를 통한 실시간 전달
    if (typeof supabaseClient !== 'undefined' && supabaseClient) {
      try {
        const { error } = await supabaseClient
          .from('admin_messages')
          .insert([{
            target_type: 'USER',
            target_user_id: String(recipientId),
            title: msgTitle,
            content: encodedContent,
            sender_name: senderName
          }]);
        if (error) {
          console.warn('말씀 카드 Supabase 전송 실패:', error);
        }
      } catch (err) {
        console.warn('말씀 카드 전송 예외:', err);
      }

      // 2) 백그라운드 휴대폰 Web Push 알림 발송
      const pushBody = cardPayload.note
        ? `"${cardPayload.verseText.slice(0, 45)}" — ${cardPayload.note}`
        : `"${cardPayload.verseText.slice(0, 70)}" (${refLabel})`;
      this.triggerWebPush({
        target_type: 'USER',
        target_user_id: String(recipientId),
        title: msgTitle,
        body: pushBody,
        url: './index.html?openMessages=1'
      });
    }

    // 3) 보낸 편지함에 자동 기록 (클라우드 동기화)
    if (typeof StorageService !== 'undefined' && StorageService.saveSentVerseCard) {
      StorageService.saveSentVerseCard({
        ...cardPayload,
        recipientId: String(recipientId),
        recipientName: String(recipientName)
      });
    }

    // 4) 12월 크리스마스 트리 이벤트 장식 포인트 연동 (+1P, 하루 최대 3명 합산)
    let xmasBonusText = '';
    if (typeof TalentService !== 'undefined' && TalentService.recordCheerForChristmas) {
      const xmasRes = TalentService.recordCheerForChristmas(recipientId);
      if (xmasRes && xmasRes.awarded) {
        xmasBonusText = ` · 🎄트리 +1P (${xmasRes.todayCount}/${xmasRes.dailyCap})`;
      }
    }

    this.closeSendVerseModal();
    if (typeof this.updateHomeTalentsUI === 'function') this.updateHomeTalentsUI();
    this.spawnCheerEffect();

    const costNotice = spentCost > 0 ? ` (-${spentCost} 달란트)` : '';
    this.showToast(`💌 ${recipientName}님께 ${refLabel} 말씀 카드를 보냈어요!${costNotice}${xmasBonusText}`);
  },

  _activeCardsSubTab: 'received',

  // 쪽지함 서브 탭 전환 (전체 소식 vs 말씀 카드 보관함)
  switchInboxTab(tab) {
    document.querySelectorAll('.msg-inbox-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.inboxTab === tab);
    });
    const notifSec = document.getElementById('section-notifications');
    const cardsSec = document.getElementById('section-verse-cards');
    if (notifSec) notifSec.style.display = (tab === 'all') ? 'block' : 'none';
    if (cardsSec) cardsSec.style.display = (tab === 'cards') ? 'block' : 'none';
    if (tab === 'cards') {
      this.renderSavedVerseCards();
    }
  },

  // 말씀 카드함 소분류 탭 전환 (📥 받은 편지 vs 📤 보낸 편지)
  switchCardsSubTab(sub) {
    this._activeCardsSubTab = (sub === 'sent') ? 'sent' : 'received';
    document.querySelectorAll('.cards-sub-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.cardsSub === this._activeCardsSubTab);
    });
    this.renderSavedVerseCards();
  },

  renderSavedVerseCards() {
    const listEl = document.getElementById('saved-verse-cards-list');
    const badgeEl = document.getElementById('inbox-saved-cards-count');
    const recBadge = document.getElementById('cards-received-count');
    const sentBadge = document.getElementById('cards-sent-count');
    if (!listEl) return;

    const receivedCards = (typeof StorageService !== 'undefined' && StorageService.getSavedVerseCards)
      ? StorageService.getSavedVerseCards()
      : [];
    const sentCards = (typeof StorageService !== 'undefined' && StorageService.getSentVerseCards)
      ? StorageService.getSentVerseCards()
      : [];

    if (badgeEl) badgeEl.textContent = String(receivedCards.length);
    if (recBadge) recBadge.textContent = String(receivedCards.length);
    if (sentBadge) sentBadge.textContent = String(sentCards.length);

    const mode = this._activeCardsSubTab === 'sent' ? 'sent' : 'received';
    const cards = mode === 'sent' ? sentCards : receivedCards;

    if (cards.length === 0) {
      if (mode === 'sent') {
        listEl.innerHTML = `
          <div style="text-align: center; color: var(--text-muted); padding: 38px 14px; font-size: 13px; line-height: 1.65;">
            아직 보낸 말씀 편지가 없어요 📤<br>
            성경 구절을 누르거나 양떼목장 친구 프로필에서<br>
            따뜻한 <strong>말씀 카드</strong>를 선물해 보세요!
          </div>
        `;
      } else {
        listEl.innerHTML = `
          <div style="text-align: center; color: var(--text-muted); padding: 38px 14px; font-size: 13px; line-height: 1.65;">
            아직 보관함에 저장된 받은 편지가 없어요 💌<br>
            친구가 보낸 말씀 편지를 열고 <strong>[🔖 카드 저장]</strong>을 누르면<br>
            접힌 편지봉투로 소중히 보관됩니다!
          </div>
        `;
      }
      return;
    }

    listEl.innerHTML = cards.map(c => {
      const safeId = this._escapeHtmlSafe(c.id);
      const envHtml = (typeof buildFoldedVerseEnvelopeHtml === 'function')
        ? buildFoldedVerseEnvelopeHtml(c, mode)
        : this.buildVerseCardHtml(c);
      return `
        <div class="saved-verse-card-item" onclick="App.openSavedVerseCardDetail('${safeId}', '${mode}')">
          ${envHtml}
        </div>
      `;
    }).join('');
  },

  openSavedVerseCardDetail(cardId, mode = 'received') {
    const isSent = mode === 'sent';
    const cards = isSent
      ? ((typeof StorageService !== 'undefined' && StorageService.getSentVerseCards) ? StorageService.getSentVerseCards() : [])
      : ((typeof StorageService !== 'undefined' && StorageService.getSavedVerseCards) ? StorageService.getSavedVerseCards() : []);
    const card = cards.find(c => String(c.id) === String(cardId));
    if (!card) return;

    const detailOverlay = document.getElementById('message-detail-modal-overlay');
    const contentEl = document.getElementById('message-detail-content');
    const listOverlay = document.getElementById('message-modal-overlay');
    if (!detailOverlay || !contentEl) return;

    const dateStr = card.createdAt ? new Date(card.createdAt).toLocaleString('ko-KR', {
      month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'
    }) : '보관된 말씀';

    this.currentDetailMessage = {
      id: card.id,
      isSystem: true,
      isSavedCardView: true,
      savedCardMode: mode,
      isVerseGift: true,
      verseGift: card,
      title: `${card.bookName} ${card.chapter}:${card.verse}`,
      sender: card.senderName || '양떼목장 친구',
      time: dateStr
    };

    const headerBadge = isSent
      ? `📤 보낸 말씀 편지 · To. ${this._escapeHtmlSafe(card.recipientName || '지체')}`
      : '🔖 받은 말씀 편지';

    contentEl.innerHTML = `
      <div style="margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between;">
        <span class="notif-badge badge-verse-gift">${headerBadge}</span>
        <span style="font-size: 11.5px; color: var(--text-muted, #71717a);">${dateStr}</span>
      </div>
      ${this.buildVerseCardHtml(card)}
    `;

    const footerEl = document.getElementById('message-detail-footer');
    if (footerEl) footerEl.classList.add('has-verse-card-actions');
    const saveCardBtn = document.getElementById('btn-save-verse-card');
    const replyCardBtn = document.getElementById('btn-reply-verse-card');
    const readBibleBtn = document.getElementById('btn-go-read-bible');
    if (saveCardBtn) {
      if (isSent) {
        saveCardBtn.style.display = 'none';
      } else {
        saveCardBtn.style.display = 'inline-flex';
        saveCardBtn.classList.add('saved');
        saveCardBtn.textContent = '✅ 저장됨';
      }
    }
    if (replyCardBtn) {
      if (isSent) {
        replyCardBtn.style.display = card.recipientId ? 'inline-flex' : 'none';
        replyCardBtn.textContent = '💌 또 보내기';
      } else {
        replyCardBtn.style.display = card.senderId ? 'inline-flex' : 'none';
        replyCardBtn.textContent = '💌 답장';
      }
    }
    if (readBibleBtn) readBibleBtn.textContent = `📖 ${card.bookName} ${card.chapter}장 읽기`;

    if (listOverlay) listOverlay.style.display = 'none';
    detailOverlay.style.display = 'flex';
  },

  toggleSaveCurrentVerseCard() {
    if (!this.currentDetailMessage || !this.currentDetailMessage.verseGift) return;
    const vg = this.currentDetailMessage.verseGift;
    const cardId = vg.id || this.currentDetailMessage.id;
    const btn = document.getElementById('btn-save-verse-card');

    if (StorageService.isVerseCardSaved(cardId)) {
      StorageService.deleteSavedVerseCard(cardId);
      if (btn) {
        btn.classList.remove('saved');
        btn.textContent = '🔖 카드 저장';
      }
      this.showToast('말씀 카드 보관함에서 제거했어요.');
    } else {
      StorageService.saveVerseCard({ ...vg, id: cardId });
      if (btn) {
        btn.classList.add('saved');
        btn.textContent = '✅ 저장됨';
      }
      this.showToast('🔖 내 말씀 카드 보관함에 영구 저장했어요! ✨');
    }

    const badgeEl = document.getElementById('inbox-saved-cards-count');
    if (badgeEl) badgeEl.textContent = String(StorageService.getSavedVerseCards().length);
  },

  replyToCurrentVerseCard() {
    if (!this.currentDetailMessage || !this.currentDetailMessage.verseGift) return;
    const vg = this.currentDetailMessage.verseGift;
    const isSent = this.currentDetailMessage.savedCardMode === 'sent';
    this.openSendVerseModal({
      recipientId: isSent ? vg.recipientId : vg.senderId,
      recipientName: isSent ? vg.recipientName : vg.senderName
    });
  },

  async openVerseFromCard(bookId, chapter, verse) {
    if (typeof RetroAudio !== 'undefined') RetroAudio.click();
    const detailOverlay = document.getElementById('message-detail-modal-overlay');
    const listOverlay = document.getElementById('message-modal-overlay');
    if (detailOverlay) detailOverlay.style.display = 'none';
    if (listOverlay) listOverlay.style.display = 'none';

    await this.openReader(bookId, Number(chapter) || 1);

    setTimeout(() => {
      const targetRow = document.querySelector(`#reader-verses-container [data-verse="${Number(verse) || 1}"]`);
      if (targetRow) {
        targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
        targetRow.classList.add('verse-jump-highlight');
        setTimeout(() => targetRow.classList.remove('verse-jump-highlight'), 2400);
      }
    }, 280);
  },

  // ==================== 💌 말씀 카드 오픈 & 크리스마스 이벤트 안내 팝업 ====================
  checkAndShowVerseCardLaunchModal() {
    if (typeof AuthService === 'undefined' || !AuthService.isAuthenticated()) return;
    if (localStorage.getItem('charles_verse_card_launch_notice_dismissed_v1') === 'true') return;

    // 이미 다른 중요 모달(온보딩, 푸시 동의, 완독 축하, 말씀 보내기 등)이 열려 있으면 겹치지 않도록 양보
    const blockingIds = [
      'onboarding-modal-overlay',
      'push-prompt-modal-overlay',
      'bible-completion-modal-overlay',
      'send-verse-modal-overlay',
      'message-modal-overlay'
    ];
    for (const id of blockingIds) {
      const el = document.getElementById(id);
      if (el && el.style.display === 'flex') return;
    }

    const overlay = document.getElementById('verse-card-launch-modal-overlay');
    if (overlay) {
      overlay.style.display = 'flex';
    }
  },

  closeVerseCardLaunchModal(dontShowAgain = false) {
    if (typeof RetroAudio !== 'undefined') RetroAudio.click();
    if (dontShowAgain) {
      localStorage.setItem('charles_verse_card_launch_notice_dismissed_v1', 'true');
    }
    const overlay = document.getElementById('verse-card-launch-modal-overlay');
    if (overlay) {
      overlay.style.display = 'none';
    }
  }
};

// 전역 window 객체 바인딩 (인라인 이벤트 및 DevTools 디버깅 무결성 보장)
if (typeof window !== 'undefined') {
  window.App = App;
}

