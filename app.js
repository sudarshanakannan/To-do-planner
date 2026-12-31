document.addEventListener('DOMContentLoaded', () => {
  // -----------------------------------------------------------
  // 1. State & LocalStorage Persistence
  // -----------------------------------------------------------
  const STORAGE_KEY = 'midnight_focus_planner_v1';

  const QUOTES = [
    { text: "Your future is created by what you do today, not tomorrow.", author: "Robert Kiyosaki" },
    { text: "Discipline is choosing between what you want now and what you want most.", author: "Abraham Lincoln" },
    { text: "Focus on being productive instead of busy.", author: "Tim Ferriss" },
    { text: "Small daily improvements over time lead to stunning results.", author: "Robin Sharma" },
    { text: "Action is the foundational key to all success.", author: "Pablo Picasso" },
    { text: "You don't have to be great to start, but you have to start to be great.", author: "Zig Ziglar" }
  ];

  const defaultState = {
    user: { name: 'Guest', email: '' },
    soundEnabled: true,
    quoteIndex: 0,
    quoteScheduleEnabled: false,
    quoteScheduleTime: '07:30',
    priorityMessage: 'Complete Assignment & focus on Website build',
    priorityDailyEnabled: false,
    priorityDailyTime: '11:08',
    priorityRepeatEnabled: false,
    priorityRepeatInterval: 30,
    activeCategory: 'All',
    trackerMonth: new Date().toISOString().slice(0, 7),
    sessionsCompleted: 0,
    timerDurationSec: 300,
    timerRemainingSec: 300,
    timerLabel: '5m Stretch & Water Break',
    goals: [
      { id: 'g1', title: 'Morning Hydration & Stretch', category: 'Health', records: {} },
      { id: 'g2', title: 'Website UI & Frontend Build', category: 'Work', records: {} },
      { id: 'g3', title: 'Core Subject Assignment & Notes', category: 'Study', records: {} },
      { id: 'g4', title: 'Evening Reading & Digital Detox', category: 'Personal', records: {} }
    ]
  };

  let state = loadState();

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return structuredClone(defaultState);
      const parsed = JSON.parse(saved);
      return { ...structuredClone(defaultState), ...parsed };
    } catch (err) {
      console.error('Error loading state:', err);
      return structuredClone(defaultState);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Error saving state:', err);
    }
  }

  // -----------------------------------------------------------
  // 2. Web Audio API Chime & Visual Toast Notifications
  // -----------------------------------------------------------
  let audioCtx = null;

  function playChime() {
    if (!state.soundEnabled) return;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      const now = audioCtx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);

        gain.gain.setValueAtTime(0.001, now + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.12 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 0.55);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.6);
      });
    } catch (err) {
      console.warn('Web Audio chime unavailable:', err);
    }
  }

  function showToast(title, message, type = 'gold') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    const borderClass = type === 'emerald' ? 'border-emerald-500/60' : 'border-gold-500/60';
    const iconColor = type === 'emerald' ? 'text-emerald-400' : 'text-gold-400';

    toast.className = `pointer-events-auto bg-navy-950/95 backdrop-blur-md border ${borderClass} rounded-2xl p-4 shadow-2xl flex items-start gap-3 transition-all duration-300 translate-y-2 opacity-0`;
    toast.innerHTML = `
      <div class="mt-0.5 ${iconColor} shrink-0">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
      </div>
      <div class="flex-1 min-w-0">
        <p class="text-xs font-bold uppercase tracking-wider ${iconColor}">${escapeHtml(title)}</p>
        <p class="text-xs sm:text-sm text-slate-200 mt-0.5 break-words">${escapeHtml(message)}</p>
      </div>
    `;
    container.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.remove('translate-y-2', 'opacity-0');
    });

    setTimeout(() => {
      toast.classList.add('opacity-0', 'translate-y-2');
      setTimeout(() => toast.remove(), 300);
    }, 4200);
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // -----------------------------------------------------------
  // 3. Web Notifications API Integration
  // -----------------------------------------------------------
  const notifPermBtn = document.getElementById('notifPermBtn');
  const notifStatusDot = document.getElementById('notifStatusDot');
  const notifStatusText = document.getElementById('notifStatusText');

  function updateNotificationBadge() {
    if (!('Notification' in window)) {
      notifStatusDot.className = 'w-2 h-2 rounded-full bg-slate-500';
      notifStatusText.textContent = 'Unsupported';
      return;
    }
    const perm = Notification.permission;
    if (perm === 'granted') {
      notifStatusDot.className = 'w-2 h-2 rounded-full bg-emerald-400';
      notifStatusText.textContent = 'Alerts Active';
    } else if (perm === 'denied') {
      notifStatusDot.className = 'w-2 h-2 rounded-full bg-rose-500';
      notifStatusText.textContent = 'Alerts Blocked';
    } else {
      notifStatusDot.className = 'w-2 h-2 rounded-full bg-amber-400 animate-pulse';
      notifStatusText.textContent = 'Enable Alerts';
    }
  }

  notifPermBtn.addEventListener('click', async () => {
    if (!('Notification' in window)) {
      showToast('Notifications', 'Your browser does not support desktop push notifications.');
      return;
    }
    if (Notification.permission === 'granted') {
      showToast('Alerts Ready', 'Browser notifications are already active!', 'emerald');
      return;
    }
    const result = await Notification.requestPermission();
    updateNotificationBadge();
    if (result === 'granted') {
      playChime();
      showToast('Permission Granted', 'Priority & Timer alerts are now enabled.', 'emerald');
    } else {
      showToast('Permission Needed', 'Please enable notifications in your browser site settings.');
    }
  });

  function triggerSystemAlert(title, body) {
    playChime();
    showToast(title, body);
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch (e) {
        console.warn('Notification dispatch error:', e);
      }
    }
  }

  // -----------------------------------------------------------
  // 4. Header Date, Sound Toggle & Profile Modal
  // -----------------------------------------------------------
  function renderHeaderDate() {
    const now = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('headerDateDisplay').textContent = now.toLocaleDateString('en-US', options);
  }

  const soundToggleBtn = document.getElementById('soundToggleBtn');
  const soundOnIcon = document.getElementById('soundOnIcon');
  const soundOffIcon = document.getElementById('soundOffIcon');

  function updateSoundUI() {
    if (state.soundEnabled) {
      soundOnIcon.classList.remove('hidden');
      soundOffIcon.classList.add('hidden');
    } else {
      soundOnIcon.classList.add('hidden');
      soundOffIcon.classList.remove('hidden');
    }
  }

  soundToggleBtn.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    saveState();
    updateSoundUI();
    if (state.soundEnabled) playChime();
  });

  // Profile Modal
  const profileModal = document.getElementById('profileModal');
  const openProfileModalBtn = document.getElementById('openProfileModalBtn');
  const closeProfileModalBtn = document.getElementById('closeProfileModalBtn');
  const profileForm = document.getElementById('profileForm');
  const profileNameInput = document.getElementById('profileNameInput');
  const profileEmailInput = document.getElementById('profileEmailInput');
  const guestModeBtn = document.getElementById('guestModeBtn');

  function updateProfileUI() {
    const name = (state.user && state.user.name) ? state.user.name.trim() : 'Guest';
    document.getElementById('userDisplayName').textContent = name || 'Guest';
    document.getElementById('userAvatarInitial').textContent = (name[0] || 'G').toUpperCase();
  }

  openProfileModalBtn.addEventListener('click', () => {
    profileNameInput.value = state.user.name === 'Guest' ? '' : state.user.name;
    profileEmailInput.value = state.user.email || '';
    profileModal.classList.remove('hidden');
    profileModal.classList.add('flex');
  });

  function closeProfileModal() {
    profileModal.classList.add('hidden');
    profileModal.classList.remove('flex');
  }

  closeProfileModalBtn.addEventListener('click', closeProfileModal);
  profileModal.addEventListener('click', (e) => {
    if (e.target === profileModal) closeProfileModal();
  });

  profileForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameVal = profileNameInput.value.trim() || 'Guest';
    const emailVal = profileEmailInput.value.trim();
    state.user = { name: nameVal, email: emailVal };
    saveState();
    updateProfileUI();
    closeProfileModal();
    showToast('Profile Updated', `Welcome back, ${nameVal}!`, 'emerald');
  });

  guestModeBtn.addEventListener('click', () => {
    state.user = { name: 'Guest', email: '' };
    saveState();
    updateProfileUI();
    closeProfileModal();
    showToast('Guest Mode', 'Continuing as Guest with local browser sync.');
  });

  // -----------------------------------------------------------
  // 5. Quote Banner & Top Priority Spotlight
  // -----------------------------------------------------------
  const quoteTextEl = document.getElementById('quoteText');
  const quoteAuthorEl = document.getElementById('quoteAuthor');
  const nextQuoteBtn = document.getElementById('nextQuoteBtn');
  const sendQuoteNowBtn = document.getElementById('sendQuoteNowBtn');
  const quoteScheduleToggle = document.getElementById('quoteScheduleToggle');
  const quoteScheduleTime = document.getElementById('quoteScheduleTime');

  function renderQuote() {
    const q = QUOTES[state.quoteIndex % QUOTES.length];
    quoteTextEl.textContent = `"${q.text}"`;
    quoteAuthorEl.textContent = `— ${q.author}`;
  }

  nextQuoteBtn.addEventListener('click', () => {
    state.quoteIndex = (state.quoteIndex + 1) % QUOTES.length;
    saveState();
    renderQuote();
  });

  sendQuoteNowBtn.addEventListener('click', () => {
    const q = QUOTES[state.quoteIndex % QUOTES.length];
    triggerSystemAlert('Daily Spark Motivation', `"${q.text}" — ${q.author}`);
  });

  quoteScheduleToggle.checked = state.quoteScheduleEnabled;
  quoteScheduleTime.value = state.quoteScheduleTime;

  quoteScheduleToggle.addEventListener('change', () => {
    state.quoteScheduleEnabled = quoteScheduleToggle.checked;
    saveState();
    if (state.quoteScheduleEnabled) {
      showToast('Quote Scheduled', `Daily motivation set for ${state.quoteScheduleTime}`);
    }
  });

  quoteScheduleTime.addEventListener('change', () => {
    state.quoteScheduleTime = quoteScheduleTime.value;
    saveState();
  });

  // Priority Spotlight
  const priorityMessageInput = document.getElementById('priorityMessageInput');
  const sendPriorityNowBtn = document.getElementById('sendPriorityNowBtn');
  const toggleAlertDrawerBtn = document.getElementById('toggleAlertDrawerBtn');
  const alertSettingsDrawer = document.getElementById('alertSettingsDrawer');
  const drawerChevron = document.getElementById('drawerChevron');
  const priorityDailyToggle = document.getElementById('priorityDailyToggle');
  const priorityDailyTime = document.getElementById('priorityDailyTime');
  const priorityRepeatToggle = document.getElementById('priorityRepeatToggle');
  const priorityRepeatInterval = document.getElementById('priorityRepeatInterval');

  priorityMessageInput.value = state.priorityMessage;
  priorityDailyToggle.checked = state.priorityDailyEnabled;
  priorityDailyTime.value = state.priorityDailyTime;
  priorityRepeatToggle.checked = state.priorityRepeatEnabled;
  priorityRepeatInterval.value = String(state.priorityRepeatInterval);

  priorityMessageInput.addEventListener('input', () => {
    state.priorityMessage = priorityMessageInput.value;
    saveState();
  });

  sendPriorityNowBtn.addEventListener('click', () => {
    const msg = state.priorityMessage.trim() || 'Stay focused on your top priority!';
    triggerSystemAlert('TOP PRIORITY ALERT', msg);
  });

  toggleAlertDrawerBtn.addEventListener('click', () => {
    const isHidden = alertSettingsDrawer.classList.contains('hidden');
    if (isHidden) {
      alertSettingsDrawer.classList.remove('hidden');
      drawerChevron.classList.add('rotate-180');
    } else {
      alertSettingsDrawer.classList.add('hidden');
      drawerChevron.classList.remove('rotate-180');
    }
  });

  let repeatIntervalId = null;
  function setupRepeatNudge() {
    if (repeatIntervalId) {
      clearInterval(repeatIntervalId);
      repeatIntervalId = null;
    }
    if (state.priorityRepeatEnabled) {
      const mins = parseInt(state.priorityRepeatInterval, 10) || 30;
      repeatIntervalId = setInterval(() => {
        const msg = state.priorityMessage.trim() || 'Focus check-in!';
        triggerSystemAlert(`Priority Nudge (${mins}m)`, msg);
      }, mins * 60 * 1000);
    }
  }

  priorityDailyToggle.addEventListener('change', () => {
    state.priorityDailyEnabled = priorityDailyToggle.checked;
    saveState();
    if (state.priorityDailyEnabled) {
      showToast('Daily Priority Scheduled', `Alert armed for ${state.priorityDailyTime}`);
    }
  });

  priorityDailyTime.addEventListener('change', () => {
    state.priorityDailyTime = priorityDailyTime.value;
    saveState();
  });

  priorityRepeatToggle.addEventListener('change', () => {
    state.priorityRepeatEnabled = priorityRepeatToggle.checked;
    saveState();
    setupRepeatNudge();
    if (state.priorityRepeatEnabled) {
      showToast('Repeat Nudge Active', `You will be nudged every ${state.priorityRepeatInterval} mins.`);
    }
  });

  priorityRepeatInterval.addEventListener('change', () => {
    state.priorityRepeatInterval = parseInt(priorityRepeatInterval.value, 10);
    saveState();
    setupRepeatNudge();
  });

  // Background Scheduler Check (runs every 20 seconds for exact HH:MM matches)
  let lastTriggeredMinuteKey = '';
  setInterval(() => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const currentHHMM = `${hh}:${mm}`;
    const dateMinuteKey = `${now.toDateString()}-${currentHHMM}`;

    if (lastTriggeredMinuteKey === dateMinuteKey) return;

    if (state.quoteScheduleEnabled && state.quoteScheduleTime === currentHHMM) {
      lastTriggeredMinuteKey = dateMinuteKey;
      const q = QUOTES[state.quoteIndex % QUOTES.length];
      triggerSystemAlert('Scheduled Daily Spark', `"${q.text}" — ${q.author}`);
    }

    if (state.priorityDailyEnabled && state.priorityDailyTime === currentHHMM) {
      lastTriggeredMinuteKey = dateMinuteKey;
      triggerSystemAlert('Scheduled Priority Alert', state.priorityMessage);
    }
  }, 20000);

  // -----------------------------------------------------------
  // 6. Multi-Day Daily Goals & Activity Tracker Matrix
  // -----------------------------------------------------------
  const trackerTableHead = document.getElementById('trackerTableHead');
  const trackerTableBody = document.getElementById('trackerTableBody');
  const categoryFilterBar = document.getElementById('categoryFilterBar');
  const addGoalForm = document.getElementById('addGoalForm');
  const newGoalTitleInput = document.getElementById('newGoalTitleInput');
  const newGoalCategorySelect = document.getElementById('newGoalCategorySelect');
  const completionBadge = document.getElementById('completionBadge');
  const previousMonthBtn = document.getElementById('previousMonthBtn');
  const currentMonthBtn = document.getElementById('currentMonthBtn');
  const nextMonthBtn = document.getElementById('nextMonthBtn');

  const CATEGORY_META = {
    Study: { dot: 'bg-sky-400', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
    Health: { dot: 'bg-emerald-400', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
    Work: { dot: 'bg-amber-400', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
    Personal: { dot: 'bg-purple-400', badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30' }
  };

  function toLocalIsoDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // Build every day in the selected calendar month.
  function getMonthDays() {
    const days = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const monthKey = state.trackerMonth || toLocalIsoDate(today).slice(0, 7);
    const [year, month] = monthKey.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();

    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const d = new Date(year, month - 1, dayNum);
      const isoKey = toLocalIsoDate(d);
      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
      days.push({
        isoKey,
        dayName,
        dayNum,
        isToday: isoKey === toLocalIsoDate(today)
      });
    }
    return days;
  }

  function renderTrackerGrid() {
    const days = getMonthDays();
    const monthDate = new Date(state.trackerMonth + '-01T00:00:00');
    currentMonthBtn.textContent = monthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    // Render Table Header
    let headHtml = `
      <th class="sticky left-0 z-20 bg-navy-950 px-3.5 py-3 font-bold text-slate-200 min-w-[190px] border-r border-navy-800">
        Goal / Activity
      </th>
    `;
    days.forEach(d => {
      const todayHighlight = d.isToday
        ? 'bg-gold-500/20 text-gold-300 border-b-2 border-gold-400'
        : '';
      headHtml += `
        <th class="px-1.5 py-2 text-center min-w-[44px] ${todayHighlight}">
          <div class="text-[10px] font-bold">${d.dayName}</div>
          <div class="text-[10px] font-mono ${d.isToday ? 'text-gold-400 font-bold' : 'text-slate-500'}">${d.dayNum}</div>
        </th>
      `;
    });
    headHtml += `<th class="px-2 py-2 text-center w-10"></th>`;
    trackerTableHead.innerHTML = headHtml;

    // Filter goals
    const filteredGoals = state.activeCategory === 'All'
      ? state.goals
      : state.goals.filter(g => g.category === state.activeCategory);

    if (filteredGoals.length === 0) {
      trackerTableBody.innerHTML = `
        <tr>
          <td colspan="${days.length + 2}" class="px-4 py-8 text-center text-xs text-slate-400">
            No goals in <strong class="text-gold-400">${escapeHtml(state.activeCategory)}</strong> yet. Add one above!
          </td>
        </tr>
      `;
      updateCompletionStats(days);
      return;
    }

    let bodyHtml = '';
    filteredGoals.forEach(goal => {
      const meta = CATEGORY_META[goal.category] || CATEGORY_META.Work;
      bodyHtml += `
        <tr class="hover:bg-navy-800/40 transition group">
          <td class="sticky left-0 z-10 bg-navy-900 group-hover:bg-navy-800 px-3.5 py-2.5 border-r border-navy-800">
            <div class="flex items-center justify-between gap-2">
              <span class="font-medium text-slate-100 text-xs sm:text-sm truncate max-w-[140px]" title="${escapeHtml(goal.title)}">
                ${escapeHtml(goal.title)}
              </span>
              <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded border ${meta.badge} shrink-0">
                ${escapeHtml(goal.category)}
              </span>
            </div>
          </td>
      `;

      days.forEach(d => {
        const status = goal.records[d.isoKey] || 'pending'; // 'pending' | 'done' | 'skipped'
        let btnClasses = 'bg-navy-950/80 border-navy-700 hover:border-gold-400/70 text-transparent';
        let symbol = '·';

        if (status === 'done') {
          btnClasses = 'bg-emerald-500/20 border-emerald-500 text-emerald-400 shadow-sm shadow-emerald-500/10';
          symbol = '✓';
        } else if (status === 'skipped') {
          btnClasses = 'bg-rose-500/20 border-rose-500 text-rose-400';
          symbol = '✕';
        }

        const todayColTint = d.isToday ? 'bg-gold-500/5' : '';

        bodyHtml += `
          <td class="p-1.5 text-center ${todayColTint}">
            <button type="button"
              data-goal-id="${goal.id}"
              data-date="${d.isoKey}"
              aria-label="Toggle status for ${escapeHtml(goal.title)} on ${d.isoKey}"
              class="status-cell-btn w-7 h-7 rounded-lg border ${btnClasses} font-bold text-xs inline-flex items-center justify-center transition active:scale-90">
              ${symbol}
            </button>
          </td>
        `;
      });

      bodyHtml += `
          <td class="p-1.5 text-center">
            <button type="button" data-delete-goal="${goal.id}" title="Delete Goal"
              class="delete-goal-btn text-slate-500 hover:text-rose-400 p-1 rounded-lg transition">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </td>
        </tr>
      `;
    });

    trackerTableBody.innerHTML = bodyHtml;
    updateCompletionStats(days);
  }

  function updateCompletionStats(days) {
    if (state.goals.length === 0) {
      completionBadge.textContent = '0% Done';
      return;
    }

    const todayKey = days.find(d => d.isToday)?.isoKey;
    if (todayKey && state.trackerMonth === todayKey.slice(0, 7)) {
      const doneCount = state.goals.filter(g => g.records[todayKey] === 'done').length;
      const pct = Math.round((doneCount / state.goals.length) * 100);
      completionBadge.textContent = `${pct}% Today (${doneCount}/${state.goals.length})`;
      return;
    }

    let doneCount = 0;
    let trackedCount = 0;
    state.goals.forEach(goal => {
      days.forEach(day => {
        if (goal.records[day.isoKey] === 'done') doneCount++;
        if (goal.records[day.isoKey] === 'done' || goal.records[day.isoKey] === 'skipped') trackedCount++;
      });
    });
    const pct = trackedCount === 0 ? 0 : Math.round((doneCount / trackedCount) * 100);
    completionBadge.textContent = `${pct}% Month`;
  }

  // Cycle Status: pending -> done -> skipped -> pending
  trackerTableBody.addEventListener('click', (e) => {
    const cellBtn = e.target.closest('.status-cell-btn');
    if (cellBtn) {
      const goalId = cellBtn.dataset.goalId;
      const dateKey = cellBtn.dataset.date;
      const goal = state.goals.find(g => g.id === goalId);
      if (!goal) return;

      const current = goal.records[dateKey] || 'pending';
      const next = current === 'pending' ? 'done' : (current === 'done' ? 'skipped' : 'pending');

      if (next === 'pending') {
        delete goal.records[dateKey];
      } else {
        goal.records[dateKey] = next;
      }
      saveState();
      renderTrackerGrid();
      return;
    }

    const delBtn = e.target.closest('.delete-goal-btn');
    if (delBtn) {
      const goalId = delBtn.dataset.deleteGoal;
      state.goals = state.goals.filter(g => g.id !== goalId);
      saveState();
      renderTrackerGrid();
      showToast('Goal Removed', 'Activity removed from your tracker.');
    }
  });

  // Category Filter Pills
  categoryFilterBar.addEventListener('click', (e) => {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    state.activeCategory = pill.dataset.category;
    saveState();
    updateFilterPillsUI();
    renderTrackerGrid();
  });

  function updateFilterPillsUI() {
    document.querySelectorAll('.filter-pill').forEach(btn => {
      if (btn.dataset.category === state.activeCategory) {
        btn.className = 'filter-pill active px-3.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 bg-gold-500 text-navy-950 shadow-sm';
      } else {
        btn.className = 'filter-pill px-3.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 bg-navy-900 text-slate-300 hover:bg-navy-700 border border-navy-700';
      }
    });
  }

  function shiftTrackerMonth(offset) {
    const [year, month] = (state.trackerMonth || toLocalIsoDate(new Date()).slice(0, 7)).split('-').map(Number);
    const nextMonth = new Date(year, month - 1 + offset, 1);
    state.trackerMonth = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`;
    saveState();
    renderTrackerGrid();
  }

  previousMonthBtn.addEventListener('click', () => shiftTrackerMonth(-1));
  nextMonthBtn.addEventListener('click', () => shiftTrackerMonth(1));
  currentMonthBtn.addEventListener('click', () => {
    state.trackerMonth = toLocalIsoDate(new Date()).slice(0, 7);
    saveState();
    renderTrackerGrid();
  });

  // Add New Goal
  addGoalForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = newGoalTitleInput.value.trim();
    const category = newGoalCategorySelect.value;
    if (!title) return;

    state.goals.push({
      id: 'g_' + Date.now(),
      title,
      category,
      records: {}
    });
    newGoalTitleInput.value = '';
    saveState();
    renderTrackerGrid();
    showToast('Goal Added', `"${title}" added to ${category}.`, 'emerald');
  });

  // -----------------------------------------------------------
  // 7. Focus & Reminder Circular Countdown Timer
  // -----------------------------------------------------------
  const timerDisplay = document.getElementById('timerDisplay');
  const timerProgressCircle = document.getElementById('timerProgressCircle');
  const timerLabelInput = document.getElementById('timerLabelInput');
  const customMinInput = document.getElementById('customMinInput');
  const customSecInput = document.getElementById('customSecInput');
  const setCustomTimerBtn = document.getElementById('setCustomTimerBtn');
  const startPauseTimerBtn = document.getElementById('startPauseTimerBtn');
  const startPauseLabel = document.getElementById('startPauseLabel');
  const playIcon = document.getElementById('playIcon');
  const pauseIcon = document.getElementById('pauseIcon');
  const resetTimerBtn = document.getElementById('resetTimerBtn');
  const timerStateBadge = document.getElementById('timerStateBadge');
  const sessionsCountEl = document.getElementById('sessionsCount');
  const testChimeBtn = document.getElementById('testChimeBtn');

  const CIRCLE_RADIUS = 70;
  const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;
  timerProgressCircle.style.strokeDasharray = `${CIRCLE_CIRCUMFERENCE} ${CIRCLE_CIRCUMFERENCE}`;

  let timerInterval = null;
  let isTimerRunning = false;

  timerLabelInput.value = state.timerLabel;
  sessionsCountEl.textContent = state.sessionsCompleted;

  timerLabelInput.addEventListener('input', () => {
    state.timerLabel = timerLabelInput.value;
    saveState();
  });

  function renderTimer() {
    const mins = Math.floor(state.timerRemainingSec / 60);
    const secs = state.timerRemainingSec % 60;
    timerDisplay.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    const total = Math.max(1, state.timerDurationSec);
    const fraction = state.timerRemainingSec / total;
    const offset = CIRCLE_CIRCUMFERENCE * (1 - fraction);
    timerProgressCircle.style.strokeDashoffset = offset;
  }

  function setTimerStateUI(running) {
    isTimerRunning = running;
    if (running) {
      startPauseLabel.textContent = 'Pause Timer';
      playIcon.classList.add('hidden');
      pauseIcon.classList.remove('hidden');
      timerStateBadge.textContent = 'Running...';
      timerStateBadge.className = 'text-[11px] font-semibold px-2.5 py-1 rounded-full bg-gold-500/20 text-gold-400 border border-gold-500/40 animate-pulse';
    } else {
      startPauseLabel.textContent = 'Start Timer';
      playIcon.classList.remove('hidden');
      pauseIcon.classList.add('hidden');
      timerStateBadge.textContent = state.timerRemainingSec === 0 ? 'Finished' : 'Paused';
      timerStateBadge.className = 'text-[11px] font-semibold px-2.5 py-1 rounded-full bg-navy-900 text-slate-300 border border-navy-700';
    }
  }

  function startTimer() {
    if (isTimerRunning) return;
    if (state.timerRemainingSec <= 0) {
      state.timerRemainingSec = state.timerDurationSec;
    }
    setTimerStateUI(true);

    timerInterval = setInterval(() => {
      if (state.timerRemainingSec > 0) {
        state.timerRemainingSec -= 1;
        renderTimer();
      } else {
        pauseTimer();
        state.sessionsCompleted += 1;
        sessionsCountEl.textContent = state.sessionsCompleted;
        saveState();
        const label = state.timerLabel.trim() || 'Focus Timer';
        triggerSystemAlert('Timer Complete!', `${label} has finished.`);
      }
    }, 1000);
  }

  function pauseTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    setTimerStateUI(false);
    saveState();
  }

  startPauseTimerBtn.addEventListener('click', () => {
    if (isTimerRunning) {
      pauseTimer();
    } else {
      startTimer();
    }
  });

  resetTimerBtn.addEventListener('click', () => {
    pauseTimer();
    state.timerRemainingSec = state.timerDurationSec;
    timerStateBadge.textContent = 'Ready';
    saveState();
    renderTimer();
  });

  // Quick Preset Pills
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      pauseTimer();
      const mins = parseInt(btn.dataset.minutes, 10);
      const label = btn.dataset.label;
      state.timerDurationSec = mins * 60;
      state.timerRemainingSec = mins * 60;
      state.timerLabel = label;
      timerLabelInput.value = label;
      customMinInput.value = mins;
      customSecInput.value = 0;
      timerStateBadge.textContent = 'Ready';
      saveState();
      renderTimer();
    });
  });

  // Custom Minutes & Seconds
  setCustomTimerBtn.addEventListener('click', () => {
    pauseTimer();
    const m = Math.max(0, Math.min(180, parseInt(customMinInput.value, 10) || 0));
    const s = Math.max(0, Math.min(59, parseInt(customSecInput.value, 10) || 0));
    const totalSec = Math.max(5, m * 60 + s); // Minimum 5 seconds
    state.timerDurationSec = totalSec;
    state.timerRemainingSec = totalSec;
    timerStateBadge.textContent = 'Ready';
    saveState();
    renderTimer();
    showToast('Custom Timer Set', `Configured for ${Math.floor(totalSec / 60)}m ${totalSec % 60}s.`);
  });

  testChimeBtn.addEventListener('click', () => {
    playChime();
    showToast('Audio Check', 'Gentle completion chime played!');
  });

  // -----------------------------------------------------------
  // 8. Initial Render Bootstrapping
  // -----------------------------------------------------------
  renderHeaderDate();
  updateNotificationBadge();
  updateSoundUI();
  updateProfileUI();
  renderQuote();
  setupRepeatNudge();
  updateFilterPillsUI();
  renderTrackerGrid();
  renderTimer();
});
