/* ========================================
   CalorieFlow — Application Logic
   ======================================== */

(function () {
    'use strict';

    // ——— Constants ———
    const STORAGE_KEYS = {
        ENTRIES: 'calorieflow_entries',
        GOAL: 'calorieflow_goal',
    };

    const MEAL_EMOJIS = {
        breakfast: '🌅',
        lunch: '☀️',
        dinner: '🌙',
        snack: '🍿',
    };

    const DEFAULT_GOAL = 2000;

    // ——— State ———
    let currentDate = new Date();
    let dailyGoal = DEFAULT_GOAL;

    // ——— DOM Elements ———
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    const dom = {
        // Progress
        progressRingFill: $('#progress-ring-fill'),
        progressConsumed: $('#progress-consumed'),
        progressGoal: $('#progress-goal'),
        statRemainingValue: $('#stat-remaining-value'),
        statEntriesValue: $('#stat-entries-value'),
        statAvgValue: $('#stat-avg-value'),

        // Date
        dateLabel: $('#date-label'),
        dateFull: $('#date-full'),
        btnPrevDay: $('#btn-prev-day'),
        btnNextDay: $('#btn-next-day'),

        // Meal summaries
        mealCalBreakfast: $('#meal-cal-breakfast'),
        mealCalLunch: $('#meal-cal-lunch'),
        mealCalDinner: $('#meal-cal-dinner'),
        mealCalSnack: $('#meal-cal-snack'),

        // Form
        entryForm: $('#entry-form'),
        foodName: $('#food-name'),
        foodCalories: $('#food-calories'),
        foodMeal: $('#food-meal'),

        // Log
        foodLogList: $('#food-log-list'),
        emptyState: $('#empty-state'),
        btnClearAll: $('#btn-clear-all'),

        // Weekly chart
        weeklyChart: $('#weekly-chart'),

        // Settings modal
        btnSettings: $('#btn-settings'),
        modalOverlay: $('#modal-overlay'),
        btnModalClose: $('#btn-modal-close'),
        btnCancelGoal: $('#btn-cancel-goal'),
        btnSaveGoal: $('#btn-save-goal'),
        goalInput: $('#goal-input'),
        presetBtns: $$('.preset-btn'),

        // Toast
        toastContainer: $('#toast-container'),
    };

    // ——— SVG Gradient Injection ———
    function injectRingGradient() {
        const svg = document.querySelector('.progress-ring');
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        const gradient = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
        gradient.setAttribute('id', 'ring-gradient');
        gradient.setAttribute('x1', '0%');
        gradient.setAttribute('y1', '0%');
        gradient.setAttribute('x2', '100%');
        gradient.setAttribute('y2', '100%');

        const stop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        stop1.setAttribute('offset', '0%');
        stop1.setAttribute('stop-color', '#FF6B35');

        const stop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        stop2.setAttribute('offset', '100%');
        stop2.setAttribute('stop-color', '#F7C948');

        gradient.appendChild(stop1);
        gradient.appendChild(stop2);
        defs.appendChild(gradient);
        svg.insertBefore(defs, svg.firstChild);
    }

    // ——— LocalStorage Helpers ———
    function loadGoal() {
        const stored = localStorage.getItem(STORAGE_KEYS.GOAL);
        dailyGoal = stored ? parseInt(stored, 10) : DEFAULT_GOAL;
    }

    function saveGoal(goal) {
        dailyGoal = goal;
        localStorage.setItem(STORAGE_KEYS.GOAL, goal.toString());
    }

    function loadAllEntries() {
        const stored = localStorage.getItem(STORAGE_KEYS.ENTRIES);
        return stored ? JSON.parse(stored) : {};
    }

    function saveAllEntries(allEntries) {
        localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(allEntries));
    }

    function getDateKey(date) {
        const d = new Date(date);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function getEntriesForDate(date) {
        const all = loadAllEntries();
        const key = getDateKey(date);
        return all[key] || [];
    }

    function setEntriesForDate(date, entries) {
        const all = loadAllEntries();
        const key = getDateKey(date);
        if (entries.length === 0) {
            delete all[key];
        } else {
            all[key] = entries;
        }
        saveAllEntries(all);
    }

    // ——— Date Helpers ———
    function isToday(date) {
        const today = new Date();
        return getDateKey(date) === getDateKey(today);
    }

    function isFuture(date) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const d = new Date(date);
        d.setHours(0, 0, 0, 0);
        return d > today;
    }

    function formatDate(date) {
        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });
    }

    function getDateLabel(date) {
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        if (getDateKey(date) === getDateKey(today)) return 'Today';
        if (getDateKey(date) === getDateKey(yesterday)) return 'Yesterday';
        if (getDateKey(date) === getDateKey(tomorrow)) return 'Tomorrow';

        return date.toLocaleDateString('en-US', { weekday: 'long' });
    }

    // ——— Toast Notifications ———
    function showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        dom.toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('toast-exit');
            setTimeout(() => toast.remove(), 300);
        }, 2500);
    }

    // ——— Render: Progress Ring ———
    function updateProgressRing(consumed) {
        const circumference = 2 * Math.PI * 85; // r=85
        const pct = Math.min(consumed / dailyGoal, 1);
        const offset = circumference - pct * circumference;

        dom.progressRingFill.style.strokeDasharray = circumference;
        dom.progressRingFill.style.strokeDashoffset = offset;

        // Animate number
        animateNumber(dom.progressConsumed, consumed);
        dom.progressGoal.textContent = dailyGoal.toLocaleString();

        const remaining = Math.max(0, dailyGoal - consumed);
        dom.statRemainingValue.textContent = remaining.toLocaleString();
    }

    function animateNumber(el, target) {
        const current = parseInt(el.textContent.replace(/,/g, ''), 10) || 0;
        if (current === target) return;

        const duration = 600;
        const start = performance.now();

        function step(timestamp) {
            const elapsed = timestamp - start;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
            const value = Math.round(current + (target - current) * eased);
            el.textContent = value.toLocaleString();
            if (progress < 1) requestAnimationFrame(step);
        }

        requestAnimationFrame(step);
    }

    // ——— Render: Date ———
    function updateDateDisplay() {
        dom.dateLabel.textContent = getDateLabel(currentDate);
        dom.dateFull.textContent = formatDate(currentDate);

        // Disable next if today or future
        dom.btnNextDay.style.opacity = isToday(currentDate) ? '0.3' : '1';
        dom.btnNextDay.style.pointerEvents = isToday(currentDate) ? 'none' : 'auto';
    }

    // ——— Render: Meal Summaries ———
    function updateMealSummaries(entries) {
        const meals = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
        entries.forEach((e) => {
            if (meals.hasOwnProperty(e.meal)) {
                meals[e.meal] += e.calories;
            }
        });

        dom.mealCalBreakfast.textContent = `${meals.breakfast.toLocaleString()} kcal`;
        dom.mealCalLunch.textContent = `${meals.lunch.toLocaleString()} kcal`;
        dom.mealCalDinner.textContent = `${meals.dinner.toLocaleString()} kcal`;
        dom.mealCalSnack.textContent = `${meals.snack.toLocaleString()} kcal`;
    }

    // ——— Render: Food Log ———
    function renderFoodLog(entries) {
        dom.foodLogList.innerHTML = '';

        if (entries.length === 0) {
            dom.emptyState.classList.add('visible');
            dom.btnClearAll.style.display = 'none';
            return;
        }

        dom.emptyState.classList.remove('visible');
        dom.btnClearAll.style.display = 'flex';

        // Sort by time added (newest first)
        const sorted = [...entries].reverse();

        sorted.forEach((entry, reverseIndex) => {
            const realIndex = entries.length - 1 - reverseIndex;
            const el = document.createElement('div');
            el.className = 'food-entry';
            el.style.animationDelay = `${reverseIndex * 0.04}s`;

            el.innerHTML = `
                <div class="food-entry-icon" data-meal="${entry.meal}">
                    ${MEAL_EMOJIS[entry.meal] || '🍽️'}
                </div>
                <div class="food-entry-info">
                    <div class="food-entry-name">${escapeHTML(entry.name)}</div>
                    <div class="food-entry-meta">${entry.meal} • ${entry.time || ''}</div>
                </div>
                <div class="food-entry-calories">${entry.calories.toLocaleString()} kcal</div>
                <button class="food-entry-delete" data-index="${realIndex}" aria-label="Delete entry" title="Delete entry">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
            `;

            dom.foodLogList.appendChild(el);
        });
    }

    function escapeHTML(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // ——— Render: Stats ———
    function updateStats(entries) {
        const totalCalories = entries.reduce((sum, e) => sum + e.calories, 0);
        const count = entries.length;
        const avg = count > 0 ? Math.round(totalCalories / count) : 0;

        dom.statEntriesValue.textContent = count;
        dom.statAvgValue.textContent = avg.toLocaleString();

        updateProgressRing(totalCalories);
    }

    // ——— Render: Weekly Chart ———
    function renderWeeklyChart() {
        dom.weeklyChart.innerHTML = '';

        const today = new Date();
        const days = [];

        for (let i = 6; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            days.push(d);
        }

        // Find max for scaling
        let maxCal = dailyGoal;
        const dayData = days.map((d) => {
            const entries = getEntriesForDate(d);
            const total = entries.reduce((sum, e) => sum + e.calories, 0);
            if (total > maxCal) maxCal = total;
            return { date: d, total };
        });

        dayData.forEach(({ date, total }) => {
            const wrapper = document.createElement('div');
            wrapper.className = 'chart-bar-wrapper';

            const track = document.createElement('div');
            track.className = 'chart-bar-track';

            const bar = document.createElement('div');
            bar.className = 'chart-bar';
            if (isToday(date)) bar.classList.add('today');
            if (total > dailyGoal) bar.classList.add('over-goal');

            const heightPct = maxCal > 0 ? (total / maxCal) * 100 : 0;
            bar.style.height = `${Math.max(heightPct, 3)}%`;
            bar.setAttribute('data-calories', `${total.toLocaleString()} kcal`);

            const dayLabel = document.createElement('span');
            dayLabel.className = 'chart-day';
            if (isToday(date)) dayLabel.classList.add('today');
            dayLabel.textContent = date.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3);

            track.appendChild(bar);
            wrapper.appendChild(track);
            wrapper.appendChild(dayLabel);
            dom.weeklyChart.appendChild(wrapper);
        });
    }

    // ——— Full Render ———
    function renderAll() {
        updateDateDisplay();
        const entries = getEntriesForDate(currentDate);
        updateStats(entries);
        updateMealSummaries(entries);
        renderFoodLog(entries);
        renderWeeklyChart();

        // Update the log section header
        const logHeader = document.querySelector('#food-log-section .section-header h2');
        if (logHeader) {
            logHeader.textContent = isToday(currentDate) ? "Today's Log" : `${getDateLabel(currentDate)}'s Log`;
        }
    }

    // ——— Event: Add Entry ———
    function handleAddEntry(e) {
        e.preventDefault();

        const name = dom.foodName.value.trim();
        const calories = parseInt(dom.foodCalories.value, 10);
        const meal = dom.foodMeal.value;

        if (!name) {
            showToast('Please enter a food name', 'error');
            dom.foodName.focus();
            return;
        }

        if (!calories || calories <= 0) {
            showToast('Please enter valid calories', 'error');
            dom.foodCalories.focus();
            return;
        }

        const now = new Date();
        const time = now.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
        });

        const entry = {
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
            name,
            calories,
            meal,
            time,
            timestamp: now.getTime(),
        };

        const entries = getEntriesForDate(currentDate);
        entries.push(entry);
        setEntriesForDate(currentDate, entries);

        // Reset form
        dom.entryForm.reset();
        dom.foodName.focus();

        showToast(`Added ${name} — ${calories} kcal`, 'success');
        renderAll();
    }

    // ——— Event: Delete Entry ———
    function handleDeleteEntry(e) {
        const btn = e.target.closest('.food-entry-delete');
        if (!btn) return;

        const index = parseInt(btn.dataset.index, 10);
        const entries = getEntriesForDate(currentDate);

        if (index >= 0 && index < entries.length) {
            const removed = entries.splice(index, 1)[0];
            setEntriesForDate(currentDate, entries);
            showToast(`Removed ${removed.name}`, 'info');
            renderAll();
        }
    }

    // ——— Event: Clear All ———
    function handleClearAll() {
        const entries = getEntriesForDate(currentDate);
        if (entries.length === 0) return;

        if (confirm('Clear all entries for this day?')) {
            setEntriesForDate(currentDate, []);
            showToast('All entries cleared', 'info');
            renderAll();
        }
    }

    // ——— Event: Date Navigation ———
    function handlePrevDay() {
        currentDate.setDate(currentDate.getDate() - 1);
        renderAll();
    }

    function handleNextDay() {
        if (isToday(currentDate)) return;
        currentDate.setDate(currentDate.getDate() + 1);
        if (isFuture(currentDate)) {
            currentDate = new Date();
        }
        renderAll();
    }

    // ——— Event: Settings Modal ———
    function openSettingsModal() {
        dom.goalInput.value = dailyGoal;
        highlightActivePreset(dailyGoal);
        dom.modalOverlay.classList.add('active');
        dom.goalInput.focus();
    }

    function closeSettingsModal() {
        dom.modalOverlay.classList.remove('active');
    }

    function highlightActivePreset(value) {
        dom.presetBtns.forEach((btn) => {
            btn.classList.toggle('active', parseInt(btn.dataset.goal, 10) === value);
        });
    }

    function handlePresetClick(e) {
        const goal = parseInt(e.target.dataset.goal, 10);
        dom.goalInput.value = goal;
        highlightActivePreset(goal);
    }

    function handleSaveGoal() {
        const value = parseInt(dom.goalInput.value, 10);
        if (!value || value < 500 || value > 10000) {
            showToast('Please enter a goal between 500 and 10,000', 'error');
            return;
        }
        saveGoal(value);
        closeSettingsModal();
        showToast(`Daily goal set to ${value.toLocaleString()} kcal`, 'success');
        renderAll();
    }

    // ——— Keyboard Support ———
    function handleKeydown(e) {
        if (e.key === 'Escape' && dom.modalOverlay.classList.contains('active')) {
            closeSettingsModal();
        }
        if (e.key === 'ArrowLeft' && document.activeElement.tagName !== 'INPUT') {
            handlePrevDay();
        }
        if (e.key === 'ArrowRight' && document.activeElement.tagName !== 'INPUT') {
            handleNextDay();
        }
    }

    // ——— Initialize ———
    function init() {
        // Load saved goal
        loadGoal();

        // Inject SVG gradient
        injectRingGradient();

        // Bind events
        dom.entryForm.addEventListener('submit', handleAddEntry);
        dom.foodLogList.addEventListener('click', handleDeleteEntry);
        dom.btnClearAll.addEventListener('click', handleClearAll);
        dom.btnPrevDay.addEventListener('click', handlePrevDay);
        dom.btnNextDay.addEventListener('click', handleNextDay);

        // Settings modal
        dom.btnSettings.addEventListener('click', openSettingsModal);
        dom.btnModalClose.addEventListener('click', closeSettingsModal);
        dom.btnCancelGoal.addEventListener('click', closeSettingsModal);
        dom.btnSaveGoal.addEventListener('click', handleSaveGoal);
        dom.modalOverlay.addEventListener('click', (e) => {
            if (e.target === dom.modalOverlay) closeSettingsModal();
        });

        // Preset buttons
        dom.presetBtns.forEach((btn) => {
            btn.addEventListener('click', handlePresetClick);
        });

        // Goal input sync with presets
        dom.goalInput.addEventListener('input', () => {
            const val = parseInt(dom.goalInput.value, 10);
            highlightActivePreset(val);
        });

        // Enter key in goal input
        dom.goalInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                handleSaveGoal();
            }
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', handleKeydown);

        // Initial render
        renderAll();
    }

    // Start
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
