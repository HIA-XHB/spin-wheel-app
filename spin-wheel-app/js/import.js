/**
 * Import module - QQ Music import and text parsing
 */
const Import = (() => {
    /**
     * Parse pasted text into a list of names.
     * Handles multiple formats:
     *   - One item per line
     *   - Comma-separated: "张三, 李四, 王五"
     *   - Chinese comma: "张三，李四，王五"
     *   - Numbered: "1. 张三 2. 李四"
     *   - QQ Music format: "歌曲名 - 歌手名" -> extracts song name
     *   - JSON array: '["a", "b"]'
     */
    function parseText(text) {
        if (!text || !text.trim()) return [];

        const trimmed = text.trim();

        // Try JSON array
        if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
            try {
                const arr = JSON.parse(trimmed);
                if (Array.isArray(arr)) {
                    return arr.map(String).filter(n => n.trim());
                }
            } catch (e) { /* not JSON, fall through */ }
        }

        // Split by newlines first
        let lines = trimmed.split(/[\n\r]+/).filter(Boolean);

        // If only one line, try comma splitting
        if (lines.length === 1) {
            // Try Chinese/English commas
            const commaSplit = lines[0].split(/[,，、;；]+/).filter(Boolean);
            if (commaSplit.length > 1) {
                lines = commaSplit;
            }
        }

        // Process each line
        const names = [];
        for (let line of lines) {
            line = line.trim();
            if (!line) continue;

            // Remove leading numbers and dots/brackets: "1.", "1)", "1、", "①"
            line = line.replace(/^[\d]+[.)、\s]+/, '');
            line = line.replace(/^[①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳]+[.\s]*/, '');

            // QQ Music format: "歌曲名 - 歌手名" or "歌曲名 — 歌手名"
            // Extract just the song name
            const qqMatch = line.match(/^(.+?)\s*[-—–]\s*.+$/);
            if (qqMatch) {
                line = qqMatch[1].trim();
            }

            // Remove surrounding quotes
            line = line.replace(/^["'""'']|["'""'']$/g, '');

            if (line) {
                names.push(line);
            }
        }

        return names;
    }

    /**
     * Try to fetch a QQ Music playlist page and extract song names.
     * QQ Music share URLs look like:
     *   https://y.qq.com/n/ryqq/playlist/123456
     *   https://i.y.qq.com/n2/m/share/details/taoge.html?id=123456
     *
     * Due to CORS restrictions, this often won't work from browser.
     * We attempt the fetch and gracefully handle failures.
     */
    async function fetchQQPlaylist(url) {
        // Validate URL
        if (!isQQMusicUrl(url)) {
            throw new Error('请输入有效的QQ音乐歌单链接');
        }

        // Try multiple approaches
        const errors = [];

        // Approach 1: Direct fetch (will likely fail due to CORS)
        try {
            const resp = await fetch(url, { mode: 'cors' });
            if (resp.ok) {
                const html = await resp.text();
                const songs = extractSongsFromHTML(html);
                if (songs.length > 0) return songs;
            }
        } catch (e) {
            errors.push('直接访问失败（CORS限制）');
        }

        // Approach 2: Try JSONP-style API endpoints
        try {
            const playlistId = extractPlaylistId(url);
            if (playlistId) {
                const apiUrl = `https://c.y.qq.com/qinhome/fcg_clientreq/cgi-bin/fcg_music_cp.fcg?cmd=get_playlist&ids=${playlistId}`;
                const resp = await fetch(apiUrl);
                if (resp.ok) {
                    const text = await resp.text();
                    const songs = parseQQAPIResponse(text);
                    if (songs.length > 0) return songs;
                }
            }
        } catch (e) {
            errors.push('API接口访问失败');
        }

        // Approach 3: Try a CORS proxy
        try {
            const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
            const resp = await fetch(proxyUrl);
            if (resp.ok) {
                const html = await resp.text();
                const songs = extractSongsFromHTML(html);
                if (songs.length > 0) return songs;
            }
        } catch (e) {
            errors.push('代理访问失败');
        }

        throw new Error(
            '无法自动获取歌单。请尝试：\n' +
            '1. 在QQ音乐App中打开歌单 → 分享 → 复制链接，粘贴到"粘贴文本"标签页\n' +
            '2. 或在QQ音乐中全选歌曲 → 复制 → 粘贴到文本框中\n' +
            `(${errors.join('；')})`
        );
    }

    function isQQMusicUrl(url) {
        return /y\.qq\.com|qqmusic/i.test(url);
    }

    function extractPlaylistId(url) {
        const patterns = [
            /playlist\/(\d+)/i,
            /id=(\d+)/i,
            /taoge\.html\?id=(\d+)/i,
            /songlist\/(\d+)/i,
        ];
        for (const p of patterns) {
            const m = url.match(p);
            if (m) return m[1];
        }
        return null;
    }

    function extractSongsFromHTML(html) {
        // Try to find song names in common patterns
        const songs = new Set();

        // Pattern 1: <li> or <div> with song title class
        const titlePatterns = [
            /<span[^>]*class="[^"]*songname[^"]*"[^>]*>([^<]+)<\/span>/gi,
            /<span[^>]*class="[^"]*song_title[^"]*"[^>]*>([^<]+)<\/span>/gi,
            /<a[^>]*class="[^"]*songname[^"]*"[^>]*>([^<]+)<\/a>/gi,
            /"songname"\s*:\s*"([^"]+)"/gi,
            /"title"\s*:\s*"([^"]+)"/gi,
        ];

        for (const pattern of titlePatterns) {
            let match;
            while ((match = pattern.exec(html)) !== null) {
                const name = match[1].trim();
                if (name && name.length > 0 && name.length < 200) {
                    songs.add(name);
                }
            }
        }

        return [...songs];
    }

    function parseQQAPIResponse(text) {
        try {
            // Try to find JSON in the response
            const jsonMatch = text.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const data = JSON.parse(jsonMatch[0]);
                // Navigate common QQ Music API response structures
                const list =
                    data?.data?.songlist ||
                    data?.data?.list ||
                    data?.songlist ||
                    data?.list ||
                    [];
                return list.map(s => s.title || s.songname || s.name || '').filter(Boolean);
            }
        } catch (e) { /* ignore parse errors */ }
        return [];
    }

    return {
        parseText,
        fetchQQPlaylist,
        isQQMusicUrl,
        extractPlaylistId,
    };
})();
