'use strict';

/* =========================================================
   FocusSprout
   集中タイマー & バーチャル・フォレストガーデン
   ========================================================= */

const STORAGE_KEY = 'focussprout_data_v1';
const TIMER_CIRCUMFERENCE = 2 * Math.PI * 44;
const VALID_PLANT_TYPES = new Set(['tree', 'cactus', 'sunflower', 'sakura']);

const $ = (id) => document.getElementById(id);


/* =========================================================
   データ初期設定
========================================================= */

function createDefaultData() {
    return {
        theme: 'dark',
        totalHarvested: 0,
        totalMinutes: 0,
        level: 1,
        xp: 0,

        forestGrid: [],
        history: [],

        encyclopedia: {
            tree: { count: 0, unlocked: true },
            cactus: { count: 0, unlocked: false },
            sunflower: { count: 0, unlocked: false },
            sakura: { count: 0, unlocked: false }
        },

        badges: [
            {
                id: 'first_sprout',
                title: 'はじまりの芽',
                desc: '初めて植物を育て上げた',
                icon: '🌱',
                unlocked: false
            },
            {
                id: 'forest_guard',
                title: '森の守り人',
                desc: '植物を計5回収穫した',
                icon: '🌲',
                unlocked: false
            },
            {
                id: 'deep_focus',
                title: '深淵の集中者',
                desc: '合計60分以上の集中を達成',
                icon: '⏳',
                unlocked: false
            },
            {
                id: 'night_owl',
                title: '夜更かしの賢者',
                desc: '夜間に集中セッションを成功',
                icon: '🌙',
                unlocked: false
            },
            {
                id: 'master_botanist',
                title: '伝説のボタニスト',
                desc: '全4種類の植物をコンプリート',
                icon: '👑',
                unlocked: false
            }
        ],

        quests: [
            {
                id: 'q1',
                text: '今日のセッションを1回成功させよう',
                target: 1,
                current: 0,
                completed: false,
                rewardXP: 50
            },
            {
                id: 'q2',
                text: '総集中時間を25分蓄積しよう',
                target: 25,
                current: 0,
                completed: false,
                rewardXP: 100
            }
        ]
    };
}


let appData = createDefaultData();


/* =========================================================
   数値の安全な変換
========================================================= */

function toNonNegativeInteger(value, fallback = 0) {
    const number = Number(value);

    return Number.isFinite(number)
        ? Math.max(0, Math.floor(number))
        : fallback;
}


/* =========================================================
   データ読み込み
========================================================= */

function loadData() {
    try {
        const savedText = localStorage.getItem(STORAGE_KEY);

        if (!savedText) return;

        const saved = JSON.parse(savedText);

        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
            return;
        }

        const defaults = createDefaultData();

        const savedEncyclopedia =
            saved.encyclopedia && typeof saved.encyclopedia === 'object'
                ? saved.encyclopedia
                : {};

        const savedBadges = Array.isArray(saved.badges)
            ? saved.badges
            : [];

        const savedQuests = Array.isArray(saved.quests)
            ? saved.quests
            : [];


        appData = {
            ...defaults,
            ...saved,

            theme: saved.theme === 'light' ? 'light' : 'dark',

            totalHarvested: toNonNegativeInteger(saved.totalHarvested),

            totalMinutes: toNonNegativeInteger(saved.totalMinutes),

            level: Math.max(
                1,
                toNonNegativeInteger(saved.level, 1)
            ),

            xp: toNonNegativeInteger(saved.xp),


            /* 森の記録 */
            forestGrid: Array.isArray(saved.forestGrid)
                ? saved.forestGrid
                    .filter((item) =>
                        item && VALID_PLANT_TYPES.has(item.plantType)
                    )
                    .slice(0, 20)
                : [],


            /* 履歴 */
            history: Array.isArray(saved.history)
                ? saved.history
                    .filter((item) =>
                        item && VALID_PLANT_TYPES.has(item.plantType)
                    )
                    .slice(0, 100)
                : [],


            /* 植物図鑑 */
            encyclopedia: Object.fromEntries(

                Object.entries(defaults.encyclopedia).map(
                    ([key, defaultInfo]) => {

                        const storedInfo =
                            savedEncyclopedia[key] || {};

                        const count =
                            toNonNegativeInteger(storedInfo.count);

                        return [
                            key,
                            {
                                ...defaultInfo,
                                ...storedInfo,

                                count,

                                unlocked:
                                    key === 'tree' ||
                                    Boolean(storedInfo.unlocked) ||
                                    count > 0
                            }
                        ];
                    }
                )
            ),


            /* 実績 */
            badges: defaults.badges.map((defaultBadge) => {

                const storedBadge = savedBadges.find(
                    (badge) =>
                        badge && badge.id === defaultBadge.id
                );

                return {
                    ...defaultBadge,
                    ...(storedBadge || {}),
                    unlocked: Boolean(storedBadge?.unlocked)
                };
            }),


            /* クエスト */
            quests: defaults.quests.map((defaultQuest) => {

                const storedQuest = savedQuests.find(
                    (quest) =>
                        quest && quest.id === defaultQuest.id
                );

                const merged = {
                    ...defaultQuest,
                    ...(storedQuest || {})
                };

                merged.target = Math.max(
                    1,
                    toNonNegativeInteger(
                        merged.target,
                        defaultQuest.target
                    )
                );

                merged.current =
                    toNonNegativeInteger(merged.current);

                merged.rewardXP =
                    toNonNegativeInteger(
                        merged.rewardXP,
                        defaultQuest.rewardXP
                    );

                merged.completed =
                    Boolean(merged.completed) ||
                    merged.current >= merged.target;

                return merged;
            })
        };

    } catch (error) {

        console.warn(
            '保存データを読み込めませんでした。初期データで起動します。',
            error
        );
    }
}


/* =========================================================
   データ保存
========================================================= */

function saveData() {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(appData)
        );

    } catch (error) {

        console.warn(
            'データを保存できませんでした。',
            error
        );
    }
}


loadData();


/* =========================================================
   テーマ・画面切り替え
========================================================= */

const htmlEl = document.documentElement;


function applyTheme() {

    htmlEl.classList.toggle(
        'dark',
        appData.theme === 'dark'
    );
}


applyTheme();


$('theme-toggle').addEventListener('click', () => {

    appData.theme =
        htmlEl.classList.contains('dark')
            ? 'light'
            : 'dark';

    applyTheme();

    saveData();
});


/* =========================================================
   画面切り替え
========================================================= */

function switchView(target) {

    const sections = [
        'timer',
        'forest',
        'sounds',
        'badges'
    ];

    if (!sections.includes(target)) return;


    sections.forEach((section) => {

        $(`view-${section}`).classList.toggle(
            'hidden',
            section !== target
        );
    });


    document.querySelectorAll('.nav-btn').forEach((button) => {

        const isActive =
            button.dataset.target === target;

        button.classList.toggle(
            'text-emerald-600',
            isActive
        );

        button.classList.toggle(
            'dark:text-emerald-400',
            isActive
        );

        button.classList.toggle(
            'text-slate-400',
            !isActive
        );
    });


    if (target === 'forest') {
        renderForestView();
    }

    if (target === 'badges') {
        renderBadgesView();
    }
}


/* =========================================================
   植物選択
========================================================= */

let selectedPlantType = 'tree';


const plantMeta = {

    tree: {
        name: '大樹の種',
        emoji: '🌳',
        stages: ['🌱', '🌿', '🪴', '🌲', '🌳']
    },

    cactus: {
        name: 'サボテンの種',
        emoji: '🌵',
        stages: ['🫘', '🌱', '🪴', '🌵', '🌵']
    },

    sunflower: {
        name: 'ひまわりの種',
        emoji: '🌻',
        stages: ['🌰', '🌱', '🌿', '🌷', '🌻']
    },

    sakura: {
        name: '桜の種',
        emoji: '🌸',
        stages: ['🌰', '🌱', '🌿', '🌸', '🌸']
    }

};

/* =========================================================
   森からのひとこと
========================================================= */

const forestMessages = [
    'ゆっくりでも大丈夫。根を張る時間も成長の一部。',
    '小さな芽も、いつか大きな森になる。',
    '焦らなくていい。あなたのペースで育っていこう。',
    '今日の一歩が、明日の緑をつくる。',
    '雨の日があるから、花は美しく咲く。',
    '休むことも、成長するための大切な時間。',
    '昨日より少しだけ前へ。それだけで十分。',
    'どんなに小さな努力も、未来の自分を育てている。',
    '森は一日ではできない。毎日の積み重ねが大切。',
    'あなたの努力は、見えないところでも根を伸ばしている。',
    '自分らしく咲けばいい。他の花と比べなくていい。',
    '今日という種を、大切に育てよう。',
    '一歩ずつ進めば、いつか大きな景色に出会える。',
    '小さな休息が、次の大きな成長につながる。',
    '完璧じゃなくてもいい。続けることに意味がある。',
    'あなたのペースで、あなたらしい花を咲かせよう。',
    '今日の努力は、未来の自分への贈り物。',
    '芽が出るまでの時間も、大切な成長の時間。',
    '比べるのは昨日の自分。少しずつ前へ。',
    '心に余白をつくると、新しい芽が育ち始める。'
];

let lastMessageIndex = -1;


/* =========================================================
   メッセージをランダム表示
========================================================= */

function updateForestMessage() {

    if (forestMessages.length === 0) return;

    let randomIndex;

    if (forestMessages.length === 1) {

        randomIndex = 0;

    } else {

        do {

            randomIndex = Math.floor(
                Math.random() * forestMessages.length
            );

        } while (randomIndex === lastMessageIndex);

    }

    lastMessageIndex = randomIndex;

    $('daily-quote').textContent =
        `「${forestMessages[randomIndex]}」`;
}



function selectPlant(type) {

    if (timerState !== 'idle' || !plantMeta[type]) {
        return;
    }

    selectedPlantType = type;


    document.querySelectorAll('.plant-sel-btn').forEach((button) => {

        const isSelected =
            button.dataset.plant === type;

        button.classList.toggle(
            'border-emerald-500',
            isSelected
        );

        button.classList.toggle(
            'border-transparent',
            !isSelected
        );

        button.classList.toggle(
            'opacity-70',
            !isSelected
        );
    });


    $('current-plant-badge-name').textContent =
        `${plantMeta[type].emoji} ${plantMeta[type].name}`;

    $('plant-visual').textContent =
        plantMeta[type].stages[0];

    $('plant-stage-label').textContent =
        '種 (Stage 1)';
}


/* =========================================================
   タイマー設定
========================================================= */


let totalSeconds = 25 * 60;
let remainingSeconds = totalSeconds;

let timerState = 'idle';
let timerInterval = null;
let sessionStartTime = null;
let sessionPausedTimeTotal = 0;
let lastPauseTimestamp = null;


/* =========================================================
   タイマー時間変更
========================================================= */


function setTimerMinutes(minutes) {
    const value = Number(minutes);

    if (
        timerState !== 'idle' ||
        !Number.isInteger(value) ||
        value < 1 ||
        value > 10800
    ) {
        return;
    }

    totalSeconds = value * 60;
    remainingSeconds = totalSeconds;

    updateTimerDisplay();

    document.querySelectorAll('.time-preset').forEach((button) => {
        const isSelected =
            Number(button.dataset.minutes) === value;

        button.classList.toggle('bg-emerald-500', isSelected);
        button.classList.toggle('text-white', isSelected);
        button.classList.toggle('shadow-md', isSelected);
        button.classList.toggle('shadow-emerald-500/20', isSelected);
    });
}



/* =========================================================
   カスタム時間モーダル
========================================================= */

function openCustomModal() {

    if (timerState === 'idle') {
        $('custom-modal').classList.remove('hidden');
    }
}


function closeCustomModal() {

    $('custom-modal').classList.add('hidden');
}



function applyCustomMinutes() {

    // 入力値を取得
    const hours = Number(
        $('custom-hours-input').value
    ) || 0;

    const minutes = Number(
        $('custom-minutes-input').value
    ) || 0;

    const seconds = Number(
        $('custom-seconds-input').value
    ) || 0;

    // 入力値のチェック
    if (
        hours < 0 || hours > 99 ||
        minutes < 0 || minutes > 59 ||
        seconds < 0 || seconds > 59 ||
        !Number.isInteger(hours) ||
        !Number.isInteger(minutes) ||
        !Number.isInteger(seconds)
    ) {
        alert('正しい時間を入力してください。');
        return;
    }

    // 合計秒数
    const customTotalSeconds =
        (hours * 3600) +
        (minutes * 60) +
        seconds;

    if (customTotalSeconds <= 0) {
        alert('1秒以上の時間を設定してください。');
        return;
    }

    if (customTotalSeconds > 359999) {
        alert('設定できる時間は99時間59分59秒までです。');
        return;
    }

    // タイマーが動いていないことを確認
    if (timerState !== 'idle') {
        alert('タイマーを停止してから設定してください。');
        return;
    }

    // タイマーの時間を更新
    clearInterval(timerInterval);
    timerInterval = null;

    totalSeconds = customTotalSeconds;
    remainingSeconds = customTotalSeconds;

    // タイマー表示を更新
    updateTimerDisplay();

    // モーダルを閉じる
    closeCustomModal();

    // 状態表示を更新
    $('timer-status-text').textContent =
        '育成待機中 (種を選ぼう)';

    $('timer-btn-text').textContent =
        '集中スタート';

    $('timer-main-btn').querySelector('i').className =
        'fa-solid fa-play text-sm';

    // プリセットボタンの選択を解除
    document.querySelectorAll('.time-preset').forEach(button => {
        button.classList.remove(
            'bg-emerald-500',
            'text-white',
            'shadow-md',
            'shadow-emerald-500/20'
        );
    });

}



/* =========================================================
   タイマー表示更新
========================================================= */


function updateTimerDisplay() {
    const hours = Math.floor(remainingSeconds / 3600);

    const minutes = Math.floor(
        (remainingSeconds % 3600) / 60
    );

    const seconds = remainingSeconds % 60;

    $('timer-display').textContent =
        `${String(hours).padStart(2, '0')}:` +
        `${String(minutes).padStart(2, '0')}:` +
        `${String(seconds).padStart(2, '0')}`;

    const progress =
        totalSeconds > 0
            ? Math.min(
                1,
                Math.max(0, remainingSeconds / totalSeconds)
            )
            : 0;

    $('timer-progress-ring').style.strokeDashoffset =
        TIMER_CIRCUMFERENCE * (1 - progress);

    const stages =
        plantMeta[selectedPlantType].stages;

    const elapsedRatio = 1 - progress;

    const stageIndex = Math.min(
        stages.length - 1,
        Math.floor(elapsedRatio * stages.length)
    );

    $('plant-visual').textContent =
        stages[stageIndex];

    $('plant-stage-label').textContent =
        `Stage ${stageIndex + 1} / ${stages.length}`;
}



/* =========================================================
   タイマー開始・一時停止切り替え
========================================================= */

function toggleTimer() {

    if (timerState === 'running') {

        pauseTimer();

    } else {

        startTimer();
    }
}


/* =========================================================
   タイマー開始
========================================================= */

function startTimer() {

    if (timerState === 'running') return;


    if (timerState === 'idle') {

        sessionStartTime = Date.now();

        sessionPausedTimeTotal = 0;

    } else if (lastPauseTimestamp !== null) {

        sessionPausedTimeTotal +=
            Date.now() - lastPauseTimestamp;

        lastPauseTimestamp = null;
    }


    timerState = 'running';


    $('timer-btn-text').textContent =
        '一時停止';

    $('timer-main-btn').querySelector('i').className =
        'fa-solid fa-pause text-sm';

    $('timer-status-text').textContent =
        '集中生育中... (タブ移動に注意)';


    clearInterval(timerInterval);


    timerInterval = setInterval(() => {

        if (remainingSeconds > 0) {

            remainingSeconds--;

            updateTimerDisplay();

        } else {

            completeSession();
        }

    }, 1000);
}


/* =========================================================
   タイマー一時停止
========================================================= */

function pauseTimer() {

    if (timerState !== 'running') return;


    timerState = 'paused';

    lastPauseTimestamp = Date.now();


    clearInterval(timerInterval);

    timerInterval = null;


    $('timer-btn-text').textContent =
        '再開する';

    $('timer-main-btn').querySelector('i').className =
        'fa-solid fa-play text-sm';

    $('timer-status-text').textContent =
        '一時停止中';
}


/* =========================================================
   タイマーリセット
========================================================= */

function resetTimer() {

    clearInterval(timerInterval);

    timerInterval = null;

    timerState = 'idle';

    sessionStartTime = null;

    sessionPausedTimeTotal = 0;

    lastPauseTimestamp = null;

    remainingSeconds = totalSeconds;


    updateTimerDisplay();


    $('timer-btn-text').textContent =
        '集中スタート';

    $('timer-main-btn').querySelector('i').className =
        'fa-solid fa-play text-sm';

    $('timer-status-text').textContent =
        '育成待機中 (種を選ぼう)';
}


/* =========================================================
   タブ離脱検知
========================================================= */

function triggerPenalty() {

    if (timerState !== 'running') return;


    clearInterval(timerInterval);

    timerInterval = null;

    timerState = 'idle';


    $('penalty-modal').classList.remove('hidden');
}


document.addEventListener('visibilitychange', () => {

    if (document.hidden) {
        triggerPenalty();
    }
});


window.addEventListener('blur', triggerPenalty);


/* =========================================================
   ペナルティモーダルを閉じる
========================================================= */

function closePenaltyModal() {

    $('penalty-modal').classList.add('hidden');

    resetTimer();
}


/* =========================================================
   セッション完了
========================================================= */

function completeSession() {

    if (!sessionStartTime) {

        alert('無効なセッションです。');

        resetTimer();

        return;
    }


    const actualElapsedMs =
        Date.now() -
        sessionStartTime -
        sessionPausedTimeTotal;

    const requiredMs =
        (totalSeconds * 1000) - 3000;


    if (actualElapsedMs < requiredMs) {

        alert(
            '不正なセッションスキップが検出されました。報酬は無効化されます。'
        );

        resetTimer();

        return;
    }


    clearInterval(timerInterval);

    timerInterval = null;

    timerState = 'idle';


    /* 紙吹雪 */
    if (typeof window.confetti === 'function') {

        window.confetti({
            particleCount: 120,
            spread: 80,
            origin: {
                y: 0.6
            }
        });
    }


    /* 獲得時間 */
    const earnedMinutes =
        Math.round(totalSeconds / 60);


    /* 基本データ更新 */
    appData.totalHarvested++;

    appData.totalMinutes += earnedMinutes;

    appData.encyclopedia[selectedPlantType].count++;

    appData.encyclopedia[selectedPlantType].unlocked = true;


    /* 森に植物を追加 */
    appData.forestGrid.unshift({

        plantType: selectedPlantType,

        timestamp: new Date().toLocaleDateString('ja-JP')

    });

    appData.forestGrid =
        appData.forestGrid.slice(0, 20);


    /* セッション履歴 */
    appData.history.unshift({

        date: new Date().toLocaleString('ja-JP'),

        plantType: selectedPlantType,

        minutes: earnedMinutes

    });

    appData.history =
        appData.history.slice(0, 100);


    /* クエスト更新 */
    appData.quests.forEach((quest) => {

        if (quest.completed) return;


        if (quest.id === 'q1') {
            quest.current++;
        }

        if (quest.id === 'q2') {
            quest.current += earnedMinutes;
        }


        if (quest.current >= quest.target) {

            quest.completed = true;

            appData.xp += quest.rewardXP;
        }
    });


    /* 経験値 */
    appData.xp += earnedMinutes * 10;


    /* レベルアップ */
    while (appData.xp >= appData.level * 200) {

        appData.xp -= appData.level * 200;

        appData.level++;
    }


    /* 実績確認 */
    checkBadges();


    /* 保存 */
    saveData();


    /* タイマーリセット */
    resetTimer();


    /* 画面更新 */
    renderForestView();

    renderBadgesView();


    /* 完了通知 */
    alert(
        `おめでとうございます！立派な ${plantMeta[selectedPlantType].name} が収穫できました！（+${earnedMinutes}分）`
    );
}


/* =========================================================
   実績バッジ確認
========================================================= */

function checkBadges() {

    const hour = new Date().getHours();


    appData.badges.forEach((badge) => {

        if (
            badge.id === 'first_sprout' &&
            appData.totalHarvested >= 1
        ) {
            badge.unlocked = true;
        }


        if (
            badge.id === 'forest_guard' &&
            appData.totalHarvested >= 5
        ) {
            badge.unlocked = true;
        }


        if (
            badge.id === 'deep_focus' &&
            appData.totalMinutes >= 60
        ) {
            badge.unlocked = true;
        }


        if (
            badge.id === 'night_owl' &&
            (hour >= 22 || hour <= 4)
        ) {
            badge.unlocked = true;
        }


        if (badge.id === 'master_botanist') {

            badge.unlocked =
                Object.values(appData.encyclopedia)
                    .every((plant) => plant.count > 0);
        }

    });
}


/* =========================================================
   DOM要素作成ヘルパー
========================================================= */

function createElement(tagName, className = '', text = '') {

    const element =
        document.createElement(tagName);

    if (className) {
        element.className = className;
    }

    if (text !== '') {
        element.textContent = String(text);
    }

    return element;
}


/* =========================================================
   森・図鑑・履歴の描画
========================================================= */

function renderForestView() {

    $('total-harvested-count').textContent =
        appData.totalHarvested;


    /* 森のグリッド */
    const grid = $('forest-grid');

    grid.replaceChildren();


    if (appData.forestGrid.length === 0) {

        grid.appendChild(
            createElement(
                'div',
                'col-span-5 text-center py-6 text-xs text-slate-400',
                'まだ収穫された植物がありません。タイマーを完了させて森を彩りましょう！'
            )
        );

    } else {

        appData.forestGrid.forEach((item) => {

            const meta =
                plantMeta[item.plantType];

            const tile = createElement(
                'div',
                'w-12 h-12 rounded-2xl glass-card flex items-center justify-center text-2xl shadow-xs border border-emerald-500/20 transform hover:scale-110 transition cursor-pointer',
                meta ? meta.emoji : '🌱'
            );

            tile.title =
                `${meta ? meta.name : '植物'} (${item.timestamp || ''})`;

            grid.appendChild(tile);
        });
    }


    /* 植物図鑑 */
    const encyclopedia =
        $('encyclopedia-list');

    encyclopedia.replaceChildren();


    Object.entries(appData.encyclopedia).forEach(([key, info]) => {

        const meta = plantMeta[key];

        if (!meta) return;


        const card = createElement(
            'div',
            'glass-card p-3 rounded-2xl flex items-center justify-between border shadow-xs'
        );

        const left = createElement(
            'div',
            'flex items-center space-x-3'
        );

        const icon = createElement(
            'div',
            'w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center text-xl',
            meta.emoji
        );

        const details = createElement('div');


        details.appendChild(
            createElement(
                'h4',
                'font-bold text-xs',
                meta.name
            )
        );

        details.appendChild(
            createElement(
                'p',
                'text-[10px] text-slate-400',
                `収穫数: ${info.count} 回`
            )
        );


        left.append(icon, details);


        const statusClass = info.unlocked
            ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
            : 'bg-slate-200 text-slate-400 dark:bg-slate-800';


        const status = createElement(
            'span',
            `text-xs font-bold px-2.5 py-1 rounded-full ${statusClass}`,
            info.unlocked ? '解放済' : '未解放'
        );


        card.append(left, status);

        encyclopedia.appendChild(card);
    });


    /* 履歴 */
    const history =
        $('history-log-container');

    history.replaceChildren();


    if (appData.history.length === 0) {

        history.appendChild(
            createElement(
                'p',
                'text-xs text-slate-400 text-center py-2',
                '履歴はありません。'
            )
        );

        return;
    }


    appData.history.forEach((item) => {

        const meta =
            plantMeta[item.plantType];

        const row = createElement(
            'div',
            'glass-card p-2.5 rounded-xl text-xs flex items-center justify-between border shadow-xs'
        );

        const left = createElement(
            'div',
            'flex items-center space-x-2'
        );


        left.append(

            createElement(
                'span',
                '',
                meta ? meta.emoji : '🌱'
            ),

            createElement(
                'span',
                'font-semibold',
                meta ? meta.name : '植物'
            ),

            createElement(
                'span',
                'text-[10px] text-slate-400',
                `(${toNonNegativeInteger(item.minutes)}分)`
            )

        );


        row.append(

            left,

            createElement(
                'span',
                'text-[10px] text-slate-400',
                item.date || ''
            )

        );


        history.appendChild(row);
    });

}


/* =========================================================
   実績・称号画面
========================================================= */

function renderBadgesView() {

    $('rpg-level').textContent =
        appData.level;

    $('rpg-total-mins').textContent =
        appData.totalMinutes;


    /* 経験値バー */
    const xpRequired =
        appData.level * 200;

    const xpPercent =
        Math.min(
            100,
            Math.round(
                (appData.xp / xpRequired) * 100
            )
        );

    $('rpg-xp-bar').style.width =
        `${xpPercent}%`;


    /* ランク */
    let rankName =
        '新米の芽吹き人';

    if (appData.level >= 3) {
        rankName = '若葉のガーデナー';
    }

    if (appData.level >= 5) {
        rankName = '森の守り人マスター';
    }

    if (appData.level >= 10) {
        rankName = '大自然の賢者';
    }

    $('rpg-rank-title').textContent =
        rankName;


    /* クエスト */
    const questsContainer =
        $('quests-container');

    questsContainer.replaceChildren();


    appData.quests.forEach((quest) => {

        const card = createElement(
            'div',
            'glass-card p-3 rounded-2xl flex items-center justify-between border shadow-xs'
        );

        const details =
            createElement('div');


        details.append(

            createElement(
                'h4',
                'font-semibold text-xs mb-1',
                quest.text
            ),

            createElement(
                'p',
                'text-[10px] text-slate-400',
                `進捗: ${quest.current} / ${quest.target} (報酬: +${quest.rewardXP}XP)`
            )

        );


        const statusClass = quest.completed
            ? 'bg-emerald-500 text-white'
            : 'bg-slate-200 text-slate-500 dark:bg-slate-800';


        card.append(

            details,

            createElement(
                'span',
                `text-xs font-bold px-2.5 py-1 rounded-full ${statusClass}`,
                quest.completed ? '達成済' : '進行中'
            )

        );


        questsContainer.appendChild(card);
    });


    /* 実績バッジ */
    const badgesGrid =
        $('badges-grid');

    badgesGrid.replaceChildren();


    appData.badges.forEach((badge) => {

        const unlockedClass =
            badge.unlocked
                ? 'border-emerald-500/50 bg-emerald-500/5'
                : 'opacity-60 grayscale';


        const card = createElement(
            'div',
            `glass-card p-3 rounded-2xl border flex items-center space-x-3 shadow-xs ${unlockedClass}`
        );


        const icon = createElement(
            'div',
            'w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-400 to-orange-400 text-white flex items-center justify-center text-xl shadow-md',
            badge.icon
        );


        const details = createElement(
            'div',
            'flex-1'
        );


        details.append(

            createElement(
                'h4',
                'font-bold text-xs',
                badge.title
            ),

            createElement(
                'p',
                'text-[10px] text-slate-400',
                badge.desc
            )

        );


        card.append(icon, details);

        badgesGrid.appendChild(card);
    });

}


/* =========================================================
   リラックスサウンド
========================================================= */

const ambientSoundsData = {

    fire: {
        title: 'たき火の音',
        desc: 'パチパチと燃える炎の音で、ゆったりした時間を。',
        icon: '🔥',
        src: 'まとめ/たき火.mp3'
    },

    stream: {
        title: 'せせらぎの音',
        desc: '川のせせらぎを聴いてリラックス',
        icon: '🌊',
        src: 'まとめ/せせらぎ.mp3'
    }

};


let currentSoundKey = 'fire';

let audioContext = null;

let noiseNode = null;

let filterNode = null;

let gainNode = null;

let isWebAudioPlaying = false;

let soundGeneration = 0;


const ambientAudio =
    $('ambientSound');

const audioSource =
    $('audioSource');

const playButton =
    $('playButton');

const volumeRange =
    $('volumeRange');

const soundWaveBadge =
    $('sound-wave-badge');


ambientAudio.volume =
    Number(volumeRange.value);

audioSource.src =
    ambientSoundsData.fire.src;


/* =========================================================
   サウンド画面更新
========================================================= */

function updateSoundUi(isPlaying, message) {

    playButton.textContent =
        isPlaying
            ? '⏸ 一時停止'
            : '▶ 再生する';

    $('status').textContent =
        message;

    soundWaveBadge.classList.toggle(
        'hidden',
        !isPlaying
    );
}


/* =========================================================
   サウンド切り替え
========================================================= */

function switchAmbientSound(key) {

    if (!ambientSoundsData[key]) return;


    stopAnySound();

    currentSoundKey = key;

    const data =
        ambientSoundsData[key];


    $('soundIcon').textContent =
        data.icon;

    $('soundTitle').textContent =
        data.title;

    $('soundDesc').textContent =
        data.desc;


    /* タブの見た目 */
    document.querySelectorAll('.sound-tab').forEach((tab, index) => {

        const isActive =
            (key === 'fire' && index === 0) ||
            (key === 'stream' && index === 1);


        tab.className = isActive

            ? 'sound-tab active py-2.5 px-3 rounded-xl border border-emerald-500/30 bg-emerald-500 text-white text-xs font-bold transition shadow-xs flex items-center justify-center space-x-1'

            : 'sound-tab py-2.5 px-3 rounded-xl border border-slate-300/30 bg-slate-200/50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 text-xs font-semibold transition hover:bg-emerald-500/20 flex items-center justify-center space-x-1';

    });


    audioSource.src =
        data.src;

    ambientAudio.load();

    updateSoundUi(false, '停止中');
}


/* =========================================================
   サウンド再生・停止
========================================================= */

async function toggleAmbientPlay() {

    if (isWebAudioPlaying || !ambientAudio.paused) {

        stopAnySound();

        return;
    }


    const requestId =
        ++soundGeneration;


    audioSource.src =
        ambientSoundsData[currentSoundKey].src;

    ambientAudio.load();


    try {

        await ambientAudio.play();


        if (requestId !== soundGeneration) {

            ambientAudio.pause();

            return;
        }


        updateSoundUi(
            true,
            `${ambientSoundsData[currentSoundKey].title} を再生中`
        );


    } catch (error) {

        if (requestId === soundGeneration) {

            await startWebAudioSynth(
                currentSoundKey,
                requestId
            );
        }
    }
}


/* =========================================================
   すべてのサウンドを停止
========================================================= */

function stopAnySound() {

    soundGeneration++;

    ambientAudio.pause();


    if (noiseNode) {

        try {
            noiseNode.stop();
        } catch (_) {
            /* すでに停止済み */
        }

        noiseNode.disconnect();

        noiseNode = null;
    }


    if (filterNode) {

        filterNode.disconnect();

        filterNode = null;
    }


    if (gainNode) {

        gainNode.disconnect();

        gainNode = null;
    }


    isWebAudioPlaying = false;


    if (
        audioContext &&
        audioContext.state === 'running'
    ) {

        audioContext
            .suspend()
            .catch((error) =>
                console.warn(
                    '音声を一時停止できませんでした。',
                    error
                )
            );
    }


    updateSoundUi(false, '停止中');
}


/* =========================================================
   Web Audio API による音声生成
========================================================= */

async function startWebAudioSynth(
    type,
    requestId = soundGeneration
) {

    if (
        isWebAudioPlaying ||
        !ambientSoundsData[type]
    ) {
        return;
    }


    try {

        const AudioContextClass =
            window.AudioContext ||
            window.webkitAudioContext;


        if (!AudioContextClass) {

            throw new Error(
                'Web Audio APIに対応していません。'
            );
        }


        if (!audioContext) {

            audioContext =
                new AudioContextClass();
        }


        if (audioContext.state === 'suspended') {

            await audioContext.resume();
        }


        if (requestId !== soundGeneration) {

            if (audioContext.state === 'running') {

                await audioContext.suspend();
            }

            return;
        }


        /* 2秒分のノイズを生成 */
        const bufferSize =
            2 * audioContext.sampleRate;

        const noiseBuffer =
            audioContext.createBuffer(
                1,
                bufferSize,
                audioContext.sampleRate
            );

        const output =
            noiseBuffer.getChannelData(0);


        for (
            let index = 0;
            index < bufferSize;
            index++
        ) {

            output[index] =
                Math.random() * 2 - 1;
        }


        /* ノイズ再生 */
        noiseNode =
            audioContext.createBufferSource();

        noiseNode.buffer =
            noiseBuffer;

        noiseNode.loop = true;


        /* フィルター */
        filterNode =
            audioContext.createBiquadFilter();

        filterNode.type =
            type === 'stream'
                ? 'lowpass'
                : 'bandpass';

        filterNode.frequency.value =
            type === 'stream'
                ? 800
                : 1200;


        /* 音量 */
        gainNode =
            audioContext.createGain();

        gainNode.gain.value =
            Number(volumeRange.value) * 0.3;


        /* 接続 */
        noiseNode.connect(filterNode);

        filterNode.connect(gainNode);

        gainNode.connect(
            audioContext.destination
        );


        noiseNode.start();


        isWebAudioPlaying = true;


        updateSoundUi(
            true,
            `${ambientSoundsData[type].title} を再生中 (シンセ生成)`
        );


    } catch (error) {

        console.error(
            'Web Audio APIで音声を生成できませんでした。',
            error
        );

        updateSoundUi(
            false,
            '音声を再生できませんでした。'
        );
    }
}


/* =========================================================
   音量調整
========================================================= */

function changeAmbientVolume(value) {

    const volume =
        Math.min(
            1,
            Math.max(0, Number(value) || 0)
        );


    ambientAudio.volume =
        volume;


    if (gainNode) {

        gainNode.gain.value =
            volume * 0.3;
    }
}


/* =========================================================
   ヘッダーのサウンドボタン
========================================================= */

$('sound-master-btn').addEventListener(
    'click',
    toggleAmbientPlay
);


/* =========================================================
   キーボード操作・初期化
========================================================= */

document.addEventListener('keydown', (event) => {

    if (event.key === 'Escape') {

        closeCustomModal();


        if (
            !$('penalty-modal')
                .classList
                .contains('hidden')
        ) {

            closePenaltyModal();
        }
    }
});


/* =========================================================
   初回表示
========================================================= */

updateTimerDisplay();

updateForestMessage();
