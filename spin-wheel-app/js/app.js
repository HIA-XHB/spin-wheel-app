/**
 * App module - main application controller
 */
(function () {
    'use strict';

    // --- DOM references ---
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    const dom = {
        canvas: $('#wheelCanvas'),
        btnSpin: $('#btnSpin'),
        btnTheme: $('#btnTheme'),
        btnSound: $('#btnSound'),
        inputName: $('#inputName'),
        btnAdd: $('#btnAdd'),
        btnImport: $('#btnImport'),
        btnClearAll: $('#btnClearAll'),
        btnShuffle: $('#btnShuffle'),
        btnClearHistory: $('#btnClearHistory'),
        nameList: $('#nameList'),
        emptyState: $('#emptyState'),
        listFooter: $('#listFooter'),
        historyList: $('#historyList'),
        historyEmpty: $('#historyEmpty'),
        itemCount: $('#itemCount'),
        itemCountSmall: $('#itemCountSmall'),
        tabs: $$('.tab'),
        panelList: $('#panelList'),
        panelHistory: $('#panelHistory'),
        // Import modal
        modalImport: $('#modalImport'),
        importTabs: $$('.import-tab'),
        importPanelText: $('#importPanelText'),
        importPanelQQ: $('#importPanelQQ'),
        importTextarea: $('#importTextarea'),
        inputQQUrl: $('#inputQQUrl'),
        importQQTextarea: $('#importQQTextarea'),
        btnFetchQQ: $('#btnFetchQQ'),
        btnCloseImport: $('#btnCloseImport'),
        btnCancelImport: $('#btnCancelImport'),
        btnConfirmImport: $('#btnConfirmImport'),
        chkReplace: $('#chkReplace'),
        chkDedup: $('#chkDedup'),
        importPreview: $('#importPreview'),
        previewList: $('#previewList'),
        previewCount: $('#previewCount'),
        // Result modal
        modalResult: $('#modalResult'),
        resultText: $('#resultText'),
        resultSubtitle: $('#resultSubtitle'),
        btnSpinAgain: $('#btnSpinAgain'),
        btnRemovePicked: $('#btnRemovePicked'),
        btnCloseResult: $('#btnCloseResult'),
        confetti: $('#confetti'),
        // Toast
        toast: $('#toast'),
    };

    let pendingImportNames = [];
    let lastPickedItem = null;
    let toastTimer = null;

    // --- Initialization ---
    function init() {
        applyTheme();
        applySound();
        Wheel.init(dom.canvas);
        refreshWheel();
        renderNameList();
        renderHistory();
        updateUI();
        bindEvents();
    }

    function applyTheme() {
        const theme = Storage.getTheme();
        if (theme === 'dark') {
            document.documentElement.setAttribute('data-theme', 'dark');
            dom.btnTheme.textContent = '☀️';
        } else {
            document.documentElement.removeAttribute('data-theme');
            dom.btnTheme.textContent = '🌙';
        }
    }

    function applySound() {
        const sound = Storage.getSound();
        dom.btnSound.textContent = sound ? '🔊' : '🔇';
    }

    // --- Wheel ---
    function refreshWheel() {
        const items = Storage.getItems();
        Wheel.setItems(items);
        updateUI();
    }

    function handleSpin() {
        if (Wheel.getIsSpinning()) return;
        const items = Storage.getItems();
        if (items.length < 2) {
            showToast('至少需要2个选项才能转动转盘', 'error');
            return;
        }

        dom.btnSpin.classList.add('spinning');
        dom.btnSpin.querySelector('.spin-btn-text').textContent = '...';

        Wheel.spin((winner) => {
            dom.btnSpin.classList.remove('spinning');
            dom.btnSpin.querySelector('.spin-btn-text').textContent = '抽一个';

            lastPickedItem = winner;
            Storage.addHistory(winner);
            renderHistory();
            showResult(winner);
        });
    }

    // --- Result ---
    function showResult(winner) {
        dom.resultText.textContent = winner;
        dom.resultSubtitle.textContent = `共 ${Storage.getItems().length} 个选项`;
        dom.modalResult.style.display = 'flex';
        spawnConfetti();
    }

    function hideResult() {
        dom.modalResult.style.display = 'none';
        dom.confetti.innerHTML = '';
    }

    function spawnConfetti() {
        const container = dom.confetti;
        container.innerHTML = '';
        const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFEAA7', '#DDA0DD',
                        '#F7DC6F', '#BB8FCE', '#85C1E9', '#82E0AA', '#F1948A'];

        for (let i = 0; i < 60; i++) {
            const piece = document.createElement('div');
            piece.className = 'confetti-piece';
            piece.style.left = Math.random() * 100 + '%';
            piece.style.top = -(Math.random() * 20) + 'px';
            piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            piece.style.width = (6 + Math.random() * 10) + 'px';
            piece.style.height = (6 + Math.random() * 10) + 'px';
            piece.style.animationDelay = Math.random() * 0.6 + 's';
            piece.style.animationDuration = (1.2 + Math.random() * 1.5) + 's';
            container.appendChild(piece);
        }
    }

    function spinAgain() {
        hideResult();
        setTimeout(() => handleSpin(), 300);
    }

    function removeAndSpin() {
        if (!lastPickedItem) return;
        const items = Storage.getItems();
        const idx = items.indexOf(lastPickedItem);
        if (idx >= 0) {
            items.splice(idx, 1);
            Storage.saveItems(items);
            refreshWheel();
            renderNameList();
            showToast(`已移除: ${lastPickedItem}`, 'success');
        }
        hideResult();
        if (items.length >= 2) {
            setTimeout(() => handleSpin(), 400);
        } else {
            showToast('选项不足，无法继续抽选', 'error');
        }
    }

    // --- Name List ---
    function renderNameList() {
        const items = Storage.getItems();
        const list = dom.nameList;
        list.innerHTML = '';

        if (items.length === 0) {
            dom.emptyState.style.display = 'flex';
            dom.listFooter.style.display = 'none';
        } else {
            dom.emptyState.style.display = 'none';
            dom.listFooter.style.display = 'flex';

            items.forEach((name, i) => {
                const li = document.createElement('li');
                li.draggable = true;
                li.dataset.index = i;
                li.innerHTML = `
                    <span class="name-index" style="background:${getIndexColor(i)};color:#fff;">${i + 1}</span>
                    <span class="name-text">${escapeHtml(name)}</span>
                    <span class="name-actions">
                        <button class="name-action-btn" data-action="edit" data-index="${i}" title="编辑">✏️</button>
                        <button class="name-action-btn danger" data-action="delete" data-index="${i}" title="删除">🗑️</button>
                    </span>
                `;
                list.appendChild(li);
            });

            // Drag & drop
            bindDragDrop();
        }
    }

    function getIndexColor(i) {
        const colors = ['#6366f1','#8b5cf6','#ec4899','#f43f5e','#f97316','#eab308','#22c55e','#14b8a6','#06b6d4','#3b82f6'];
        return colors[i % colors.length];
    }

    function bindDragDrop() {
        const items = $$('.name-list li');
        let draggedEl = null;

        items.forEach(el => {
            el.addEventListener('dragstart', (e) => {
                draggedEl = el;
                el.classList.add('dragging');
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', el.dataset.index);
            });

            el.addEventListener('dragend', () => {
                el.classList.remove('dragging');
                draggedEl = null;
                $$('.name-list li').forEach(li => li.classList.remove('drag-over'));
            });

            el.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (el !== draggedEl) {
                    el.classList.add('drag-over');
                }
            });

            el.addEventListener('dragleave', () => {
                el.classList.remove('drag-over');
            });

            el.addEventListener('drop', (e) => {
                e.preventDefault();
                el.classList.remove('drag-over');
                if (el === draggedEl) return;

                const items = Storage.getItems();
                const fromIdx = parseInt(draggedEl.dataset.index);
                const toIdx = parseInt(el.dataset.index);
                const [moved] = items.splice(fromIdx, 1);
                items.splice(toIdx, 0, moved);
                Storage.saveItems(items);
                refreshWheel();
                renderNameList();
                showToast('排序已更新');
            });
        });
    }

    function addName(name) {
        const trimmed = name.trim();
        if (!trimmed) return;
        if (trimmed.length > 50) {
            showToast('名字太长，最多50个字符', 'error');
            return;
        }

        const items = Storage.getItems();
        if (items.length >= 100) {
            showToast('最多100个选项', 'error');
            return;
        }
        if (items.includes(trimmed)) {
            showToast('该名字已存在', 'error');
            return;
        }

        items.push(trimmed);
        Storage.saveItems(items);
        refreshWheel();
        renderNameList();
        dom.inputName.value = '';
        dom.inputName.focus();

        // Scroll to bottom
        dom.nameList.parentElement.scrollTop = dom.nameList.parentElement.scrollHeight;
    }

    function editName(index) {
        const items = Storage.getItems();
        const oldName = items[index];
        const newName = prompt('编辑名字:', oldName);
        if (newName !== null && newName.trim() && newName.trim() !== oldName) {
            const trimmed = newName.trim();
            if (items.includes(trimmed) && trimmed !== oldName) {
                showToast('该名字已存在', 'error');
                return;
            }
            items[index] = trimmed;
            Storage.saveItems(items);
            refreshWheel();
            renderNameList();
            showToast('已更新');
        }
    }

    function deleteName(index) {
        const items = Storage.getItems();
        const name = items[index];
        if (confirm(`确定删除「${name}」吗？`)) {
            items.splice(index, 1);
            Storage.saveItems(items);
            refreshWheel();
            renderNameList();
            showToast(`已删除: ${name}`);
        }
    }

    function clearAll() {
        if (confirm('确定清空全部名单吗？此操作不可恢复。')) {
            Storage.saveItems([]);
            refreshWheel();
            renderNameList();
            updateUI();
            showToast('名单已清空');
        }
    }

    function shuffleList() {
        const items = Storage.getItems();
        if (items.length < 2) return;
        // Fisher-Yates shuffle
        for (let i = items.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [items[i], items[j]] = [items[j], items[i]];
        }
        Storage.saveItems(items);
        refreshWheel();
        renderNameList();
        showToast('已随机排序 🔀');
    }

    // --- History ---
    function renderHistory() {
        const history = Storage.getHistory();
        const list = dom.historyList;
        list.innerHTML = '';

        if (history.length === 0) {
            dom.historyEmpty.style.display = 'flex';
        } else {
            dom.historyEmpty.style.display = 'none';
            // Show newest first
            const reversed = [...history].reverse();
            reversed.forEach((entry, i) => {
                const li = document.createElement('li');
                const time = new Date(entry.time);
                const timeStr = formatTime(time);
                li.innerHTML = `
                    <span class="history-index">${reversed.length - i}</span>
                    <div class="history-info">
                        <div class="history-name">${escapeHtml(entry.name)}</div>
                        <div class="history-time">${timeStr}</div>
                    </div>
                    <span class="history-badge">第${reversed.length - i}次</span>
                `;
                list.appendChild(li);
            });
        }
    }

    function formatTime(date) {
        const now = new Date();
        const diff = now - date;
        if (diff < 60000) return '刚刚';
        if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
        if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const mins = String(date.getMinutes()).padStart(2, '0');
        return `${month}-${day} ${hours}:${mins}`;
    }

    // --- Import ---
    let currentImportTab = 'text';

    function openImport() {
        dom.modalImport.style.display = 'flex';
        dom.importTextarea.value = '';
        dom.inputQQUrl.value = '';
        dom.importQQTextarea.value = '';
        pendingImportNames = [];
        dom.importPreview.style.display = 'none';
        dom.btnConfirmImport.disabled = true;
        switchImportTab('text');
    }

    function closeImport() {
        dom.modalImport.style.display = 'none';
        pendingImportNames = [];
    }

    function switchImportTab(tab) {
        currentImportTab = tab;
        dom.importTabs.forEach(t => {
            t.classList.toggle('active', t.dataset.importTab === tab);
        });
        dom.importPanelText.style.display = tab === 'text' ? 'block' : 'none';
        dom.importPanelQQ.style.display = tab === 'qqmusic' ? 'block' : 'none';
    }

    function previewImport(names) {
        pendingImportNames = names;
        if (names.length === 0) {
            dom.importPreview.style.display = 'none';
            dom.btnConfirmImport.disabled = true;
            return;
        }
        dom.importPreview.style.display = 'block';
        dom.previewCount.textContent = names.length;
        dom.previewList.innerHTML = names.slice(0, 50).map(n =>
            `<span class="preview-tag">${escapeHtml(n)}</span>`
        ).join('');
        if (names.length > 50) {
            dom.previewList.innerHTML += `<span class="preview-tag">...还有 ${names.length - 50} 项</span>`;
        }
        dom.btnConfirmImport.disabled = false;
    }

    function handleImportText() {
        const text = dom.importTextarea.value;
        const names = Import.parseText(text);
        if (names.length === 0) {
            showToast('未能解析到有效名字', 'error');
            previewImport([]);
            return;
        }
        previewImport(names);
    }

    function handleImportQQText() {
        const text = dom.importQQTextarea.value;
        const names = Import.parseText(text);
        if (names.length === 0) {
            showToast('未能解析到有效名字', 'error');
            previewImport([]);
            return;
        }
        previewImport(names);
    }

    async function handleFetchQQ() {
        const url = dom.inputQQUrl.value.trim();
        if (!url) {
            showToast('请输入QQ音乐歌单链接', 'error');
            return;
        }
        if (!Import.isQQMusicUrl(url)) {
            showToast('请输入有效的QQ音乐链接', 'error');
            return;
        }

        dom.btnFetchQQ.disabled = true;
        dom.btnFetchQQ.textContent = '获取中...';
        showToast('正在获取歌单...');

        try {
            const songs = await Import.fetchQQPlaylist(url);
            if (songs.length === 0) {
                showToast('未能获取到歌曲，请尝试粘贴文本方式', 'error');
            } else {
                dom.importQQTextarea.value = songs.join('\n');
                previewImport(songs);
                showToast(`成功获取 ${songs.length} 首歌曲`, 'success');
            }
        } catch (err) {
            showToast(err.message, 'error');
            previewImport([]);
        } finally {
            dom.btnFetchQQ.disabled = false;
            dom.btnFetchQQ.textContent = '获取';
        }
    }

    function confirmImport() {
        if (pendingImportNames.length === 0) return;

        let names = pendingImportNames;

        // Dedup
        if (dom.chkDedup.checked) {
            names = [...new Set(names)];
        }

        // Replace or append
        if (dom.chkReplace.checked) {
            Storage.saveItems(names);
        } else {
            const existing = Storage.getItems();
            const merged = [...existing, ...names];
            Storage.saveItems(dom.chkDedup.checked ? [...new Set(merged)] : merged);
        }

        refreshWheel();
        renderNameList();
        closeImport();
        showToast(`已导入 ${names.length} 项`, 'success');
    }

    // --- UI ---
    function updateUI() {
        const items = Storage.getItems();
        const count = items.length;
        dom.itemCount.textContent = `${count} 项`;
        dom.itemCountSmall.textContent = `共 ${count} 项`;
        dom.btnSpin.disabled = count < 2;

        if (count < 2 && count > 0) {
            dom.btnSpin.querySelector('.spin-btn-text').textContent = '至少2项';
        } else if (count === 0) {
            dom.btnSpin.querySelector('.spin-btn-text').textContent = '抽一个';
        } else {
            dom.btnSpin.querySelector('.spin-btn-text').textContent = '抽一个';
        }
    }

    function switchTab(tabName) {
        dom.tabs.forEach(t => t.classList.toggle('active', t.dataset.tab === tabName));
        dom.panelList.style.display = tabName === 'list' ? 'flex' : 'none';
        dom.panelHistory.style.display = tabName === 'history' ? 'flex' : 'none';

        if (tabName === 'history') {
            renderHistory();
        }
    }

    // --- Toast ---
    function showToast(msg, type = '') {
        if (toastTimer) clearTimeout(toastTimer);
        const toast = dom.toast;
        toast.textContent = msg;
        toast.className = 'toast show ' + type;
        toastTimer = setTimeout(() => {
            toast.classList.remove('show');
        }, 2000);
    }

    // --- Theme ---
    function toggleTheme() {
        const current = Storage.getTheme();
        const next = current === 'dark' ? 'light' : 'dark';
        Storage.setTheme(next);
        applyTheme();
    }

    function toggleSound() {
        const current = Storage.getSound();
        Storage.setSound(!current);
        applySound();
        showToast(current ? '音效已关闭' : '音效已开启');
    }

    // --- Helpers ---
    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // --- Events ---
    function bindEvents() {
        // Spin
        dom.btnSpin.addEventListener('click', handleSpin);

        // Add name
        dom.btnAdd.addEventListener('click', () => addName(dom.inputName.value));
        dom.inputName.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') addName(dom.inputName.value);
        });

        // Name list actions (delegation)
        dom.nameList.addEventListener('click', (e) => {
            const btn = e.target.closest('.name-action-btn');
            if (!btn) return;
            const action = btn.dataset.action;
            const index = parseInt(btn.dataset.index);
            if (action === 'edit') editName(index);
            if (action === 'delete') deleteName(index);
        });

        // Clear all
        dom.btnClearAll.addEventListener('click', clearAll);

        // Shuffle
        dom.btnShuffle.addEventListener('click', shuffleList);

        // Clear history
        dom.btnClearHistory.addEventListener('click', () => {
            if (confirm('确定清空所有抽奖记录吗？')) {
                Storage.clearHistory();
                renderHistory();
                showToast('记录已清空');
            }
        });

        // Tabs
        dom.tabs.forEach(tab => {
            tab.addEventListener('click', () => switchTab(tab.dataset.tab));
        });

        // Import
        dom.btnImport.addEventListener('click', openImport);
        dom.btnCloseImport.addEventListener('click', closeImport);
        dom.btnCancelImport.addEventListener('click', closeImport);
        dom.btnConfirmImport.addEventListener('click', confirmImport);

        // Import modal tabs
        dom.importTabs.forEach(tab => {
            tab.addEventListener('click', () => switchImportTab(tab.dataset.importTab));
        });

        // Import textarea live preview
        dom.importTextarea.addEventListener('input', handleImportText);
        dom.importQQTextarea.addEventListener('input', handleImportQQText);

        // QQ Music fetch
        dom.btnFetchQQ.addEventListener('click', handleFetchQQ);

        // Close modals on overlay click
        dom.modalImport.addEventListener('click', (e) => {
            if (e.target === dom.modalImport) closeImport();
        });
        dom.modalResult.addEventListener('click', (e) => {
            if (e.target === dom.modalResult) hideResult();
        });

        // Result actions
        dom.btnSpinAgain.addEventListener('click', spinAgain);
        dom.btnRemovePicked.addEventListener('click', removeAndSpin);
        dom.btnCloseResult.addEventListener('click', hideResult);

        // Theme & sound
        dom.btnTheme.addEventListener('click', toggleTheme);
        dom.btnSound.addEventListener('click', toggleSound);

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === ' ' && e.target === document.body) {
                e.preventDefault();
                handleSpin();
            }
            if (e.key === 'Escape') {
                hideResult();
                closeImport();
            }
        });

        // Handle window resize for wheel
        let resizeDebounce;
        window.addEventListener('resize', () => {
            clearTimeout(resizeDebounce);
            resizeDebounce = setTimeout(() => {
                Wheel.resize();
                Wheel.setItems(Storage.getItems());
            }, 150);
        });
    }

    // --- Start ---
    init();
})();
