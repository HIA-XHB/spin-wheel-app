/**
 * Storage module - localStorage based persistence
 */
const Storage = (() => {
    const KEYS = {
        ITEMS: 'spin_wheel_items',
        HISTORY: 'spin_wheel_history',
        THEME: 'spin_wheel_theme',
        SOUND: 'spin_wheel_sound',
    };

    const DEFAULT_ITEMS = [
        '周杰伦', '林俊杰', '陈奕迅', '邓紫棋',
        '五月天', '薛之谦', '张惠妹', '李荣浩'
    ];

    // --- Items (name list) ---
    function getItems() {
        try {
            const raw = localStorage.getItem(KEYS.ITEMS);
            if (raw) {
                const arr = JSON.parse(raw);
                if (Array.isArray(arr) && arr.length > 0) return arr;
            }
        } catch (e) {
            // corrupted data, fall through
        }
        // first time: save defaults and return
        saveItems(DEFAULT_ITEMS);
        return [...DEFAULT_ITEMS];
    }

    function saveItems(items) {
        localStorage.setItem(KEYS.ITEMS, JSON.stringify(items));
    }

    // --- History ---
    function getHistory() {
        try {
            const raw = localStorage.getItem(KEYS.HISTORY);
            if (raw) {
                const arr = JSON.parse(raw);
                if (Array.isArray(arr)) return arr;
            }
        } catch (e) { /* ignore */ }
        return [];
    }

    function saveHistory(history) {
        // keep at most 200 records
        const trimmed = history.slice(-200);
        localStorage.setItem(KEYS.HISTORY, JSON.stringify(trimmed));
    }

    function addHistory(item) {
        const history = getHistory();
        history.push({
            name: item,
            time: new Date().toISOString(),
        });
        saveHistory(history);
    }

    function clearHistory() {
        localStorage.removeItem(KEYS.HISTORY);
    }

    // --- Preferences ---
    function getTheme() {
        return localStorage.getItem(KEYS.THEME) || 'light';
    }

    function setTheme(theme) {
        localStorage.setItem(KEYS.THEME, theme);
    }

    function getSound() {
        const v = localStorage.getItem(KEYS.SOUND);
        return v === null ? true : v === 'true';
    }

    function setSound(enabled) {
        localStorage.setItem(KEYS.SOUND, String(enabled));
    }

    return {
        getItems,
        saveItems,
        getHistory,
        saveHistory,
        addHistory,
        clearHistory,
        getTheme,
        setTheme,
        getSound,
        setSound,
    };
})();
