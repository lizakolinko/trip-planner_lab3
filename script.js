// Обрано Vue 3 (простіший шаблонний синтаксис, не потрібні JSX і Babel) та hash-based маршрутизацію: вона працює на GitHub Pages без налаштування сервера

console.log('script.js підключено');

const TRIPS_LS_KEY = 'tripPlannerTrips';
const DEFAULT_TRIP_ID = 1;

const STATUS_LABELS = {
    completed: { icon: '✔', text: 'Завершено' },
    planned: { icon: '✈', text: 'Заплановано' },
    ongoing: { icon: '●', text: 'Триває' }
};

const STOPS_LS_KEY = 'tripStops';
const STOPS_MIGRATED_KEY = 'tripStopsMigrated';
const DB_NAME = 'TripPlannerDB';
const DB_VERSION = 1;
const STORE_NAME = 'tripStops';

const pageContainer = document.querySelector('#page');

let currentApp = null;
let currentTripId = null;

// Повертає початковий набір подорожей, який використовується під час першого запуску
function getDefaultTrips() {
    return [
        {
            id: 1,
            destination: 'Лісабон, Португалія',
            days: 8,
            budget: 810,
            dates: '12–19 червня 2026',
            status: 'completed',
            image: 'assets/img/lisbon.svg',
            imageAlt: 'Краєвид на місто Лісабон з червоними дахами будинків',
            description: 'Тиждень у Лісабоні: прогулянки історичними районами Алфама та Байша, поїздка історичним трамваєм №28, день на узбережжі в Кашкайші, дегустація паштел-де-ната.'
        },
        {
            id: 2,
            destination: 'Кіото, Японія',
            days: 12,
            budget: 2400,
            dates: '3–14 листопада 2026',
            status: 'planned',
            image: 'assets/img/kyoto.svg',
            imageAlt: 'Традиційна брама-торії в Кіото на тлі гір',
            description: 'Осіннє листя, храми Фушімі-Інарі та Кінкаку-джі.'
        },
        {
            id: 3,
            destination: 'Тбілісі, Грузія',
            days: 8,
            budget: 650,
            dates: '2–9 вересня 2026',
            status: 'ongoing',
            image: 'assets/img/tbilisi.svg',
            imageAlt: 'Панорама старого Тбілісі з фунікулером',
            description: 'Сірчані бані, вулиця Шардені, поїздка до Казбегі.'
        }
    ];
}

// Читає подорожі з localStorage; якщо даних немає або вони пошкоджені, повертає початковий набір
function loadTrips() {
    try {
        const raw = localStorage.getItem(TRIPS_LS_KEY);
        const parsed = raw ? JSON.parse(raw) : null;

        if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
        }
    } catch (error) {
        console.error('Не вдалося прочитати подорожі з localStorage:', error);
    }

    return getDefaultTrips();
}

// Зберігає масив подорожей у localStorage після змін
function saveTrips(list) {
    try {
        localStorage.setItem(TRIPS_LS_KEY, JSON.stringify(list));
    } catch (error) {
        console.error('Не вдалося зберегти подорожі в localStorage:', error);
    }
}

const store = Vue.reactive({ trips: loadTrips() });

// Компонент мітки статусу: отримує ключ статусу через props і показує іконку з текстом
const StatusBadge = {
    props: ['status'],
    computed: {
        info() {
            const labels = {
                completed: { icon: '✔', text: 'Завершено' },
                planned: { icon: '✈', text: 'Заплановано' },
                ongoing: { icon: '●', text: 'Триває' }
            };

            return labels[this.status];
        }
    },
    template: `
        <span class="status" :class="'status--' + status">
            <span aria-hidden="true">{{ info.icon }}</span> {{ info.text }}
        </span>`
};

// Компонент TripCard (props: destination, days, budget та дані для відображення): вартість дня обчислюється автоматично, натискання на картку повідомляє батьківському компоненту через $emit
const TripCard = {
    components: { StatusBadge },
    props: {
        id: Number,
        destination: String,
        days: Number,
        budget: Number,
        dates: String,
        status: String,
        image: String,
        imageAlt: String,
        budgetLimit: Number
    },
    emits: ['select'],
    computed: {
        costPerDay() {
            return this.budget / this.days;
        },
        category() {
            return this.budget > this.budgetLimit ? 'expensive' : 'budget';
        }
    },
    template: `
        <article class="trip-card" :class="category"
                 :data-trip-id="id" :data-cost-per-day="Math.round(costPerDay)" @click="$emit('select', id)">
            <img v-if="image" class="trip-card__image" :src="image" :alt="imageAlt">
            <div class="trip-card__body">
                <status-badge :status="status"></status-badge>
                <h3>{{ destination }}</h3>
                <p class="trip-card__dates">{{ dates }}</p>
                <p>{{ days }} днів, {{ budget }} грн</p>
                <p class="trip-card__cost">Вартість на день: {{ Math.round(costPerDay) }} грн</p>
                <a class="view-details-link" :href="'#/trip/' + id" @click.prevent>Переглянути деталі</a>
            </div>
        </article>`
};

// Створює мітку статусу подорожі з іконкою та текстом (звичайний DOM для сторінок без Vue)
function createStatusBadge(statusKey) {
    const label = STATUS_LABELS[statusKey];
    const badge = document.createElement('span');
    const icon = document.createElement('span');

    badge.classList.add('status', `status--${statusKey}`);
    icon.textContent = label.icon;
    icon.setAttribute('aria-hidden', 'true');
    badge.append(icon, ` ${label.text}`);

    return badge;
}

// Створює рядок деталей виду «Назва: значення» з виділеною назвою
function createDetailRow(label, value) {
    const row = document.createElement('p');
    const name = document.createElement('strong');

    name.textContent = label;
    row.append(name, ` ${value}`);

    return row;
}

// Зберігає масив пунктів маршруту в localStorage у вигляді JSON-рядка
function saveToLocalStorage(items) {
    localStorage.setItem(STOPS_LS_KEY, JSON.stringify(items));
}

// Читає масив пунктів із localStorage; пошкоджені дані не ламають застосунок, а дають порожній список
function loadFromLocalStorage() {
    try {
        const raw = localStorage.getItem(STOPS_LS_KEY);
        const parsed = raw ? JSON.parse(raw) : [];

        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.error('Пошкоджені дані в localStorage:', error);
        return [];
    }
}

// Відкриває базу IndexedDB (під час першого запуску створює object store tripStops з ключем id) і повертає Promise із підключенням
function openDB() {
    if (dbPromise === null) {
        dbPromise = new Promise((resolve, reject) => {
            if (!('indexedDB' in window)) {
                reject(new Error('IndexedDB недоступна'));
                return;
            }

            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = event => {
                const db = event.target.result;

                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                }
            };

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    return dbPromise;
}

// Записує об'єкт у сховище через put: створює новий запис або оновлює наявний із тим самим id
async function putItem(item) {
    const db = await openDB();

    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(item);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

// Додає новий пункт маршруту в IndexedDB
function addItem(item) {
    return putItem(item);
}

// Оновлює наявний пункт маршруту в IndexedDB (put із тим самим id не створює дубліката)
// noinspection JSUnusedGlobalSymbols,JSUnusedLocalSymbols
function updateItem(item) {
    return putItem(item);
}

// Читає всі пункти маршруту з IndexedDB у транзакції readonly
async function getAllItems() {
    const db = await openDB();

    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const request = tx.objectStore(STORE_NAME).getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// Видаляє пункт маршруту з IndexedDB за id у транзакції readwrite
async function deleteItem(id) {
    const db = await openDB();

    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

// Одноразово переносить пункти з localStorage в IndexedDB, якщо сховище порожнє, і позначає перенесення прапорцем
async function migrateFromLocalStorage() {
    if (localStorage.getItem(STOPS_MIGRATED_KEY) === 'true') {
        return;
    }

    const existing = await getAllItems();
    const legacy = loadFromLocalStorage();

    if (existing.length === 0 && legacy.length > 0) {
        for (const stop of legacy) {
            await addItem(stop);
        }
    }

    localStorage.setItem(STOPS_MIGRATED_KEY, 'true');
}


let stops = [];
let storageMode = 'indexeddb';
let dbPromise = null;
let stopsList = null;
let stopsStatus = null;

// Повертає пункти маршруту однієї подорожі
function getTripStops(tripId) {
    return stops.filter(stop => stop.tripId === tripId);
}

// Показує повідомлення користувачу під формою маршруту; помилки підсвічуються кольором
function showStopsMessage(message, isError) {
    if (stopsStatus === null) {
        return;
    }

    stopsStatus.textContent = message;
    stopsStatus.classList.toggle('error', isError);
}

// Перетворює дату з рядка формату ISO на звичний для користувача вигляд
function formatStopDate(isoDate) {
    return new Date(isoDate).toLocaleDateString('uk-UA', { timeZone: 'UTC' });
}

// Виводить пункти поточної подорожі на сторінку, відсортовані за датою початку, або повідомлення про порожній список
function renderStops(list) {
    stopsList.innerHTML = '';

    if (list.length === 0) {
        const empty = document.createElement('p');
        empty.classList.add('stops-empty');
        empty.textContent = 'Пунктів маршруту ще немає. Додайте перший.';
        stopsList.append(empty);
        startRouteAnimation([]);
        return;
    }

    const sorted = getSortedStops(list);

    sorted.forEach(stop => {
        const card = document.createElement('article');
        const info = document.createElement('div');
        const title = document.createElement('h3');
        const link = document.createElement('a');
        const dates = document.createElement('p');
        const deleteButton = document.createElement('button');

        card.classList.add('stop-card');
        card.dataset.stopId = String(stop.id);

        info.classList.add('stop-card__info');

        link.href = `#/trip/${stop.tripId}/stop/${stop.id}`;
        link.setAttribute('data-link', '');
        link.textContent = `${stop.city}, ${stop.country}`;
        title.append(link);

        dates.classList.add('stop-card__dates');
        dates.textContent = `${formatStopDate(stop.dateFrom)} – ${formatStopDate(stop.dateTo)}`;

        info.append(title, dates);

        if (stop.notes) {
            const notes = document.createElement('p');
            notes.textContent = stop.notes;
            info.append(notes);
        }

        deleteButton.type = 'button';
        deleteButton.classList.add('stop-card__delete');
        deleteButton.dataset.id = String(stop.id);
        deleteButton.textContent = 'Видалити';

        card.append(info, deleteButton);
        stopsList.append(card);
    });

    startRouteAnimation(sorted);
}

// Перевіряє, що дата завершення не раніша за дату початку, і виставляє власне повідомлення валідації
function validateStopDates(form) {
    const from = form.elements.dateFrom;
    const to = form.elements.dateTo;

    if (from.value !== '' && to.value !== '' && to.value < from.value) {
        to.setCustomValidity('Дата завершення не може бути раніше за дату початку');
    } else {
        to.setCustomValidity('');
    }
}

// Призначає пунктам без tripId першу подорож (для даних, збережених у практичній №11), щоб вони з'явилися в маршруті
async function assignDefaultTrip() {
    for (const stop of stops) {
        if (stop.tripId === undefined) {
            stop.tripId = DEFAULT_TRIP_ID;

            if (storageMode === 'indexeddb') {
                await updateItem(stop);
            }
        }
    }

    if (storageMode === 'localstorage') {
        saveToLocalStorage(stops);
    }
}

// Початкове завантаження: відкриває IndexedDB, виконує міграцію й читає дані; якщо база недоступна, працює через localStorage
async function initStops() {
    try {
        await openDB();
        await migrateFromLocalStorage();
        stops = await getAllItems();
        storageMode = 'indexeddb';
    } catch (error) {
        console.error(error);
        storageMode = 'localstorage';
        stops = loadFromLocalStorage();
    }

    try {
        await assignDefaultTrip();
    } catch (error) {
        console.error(error);
    }
}

// Обробник надсилання форми пункту: збирає пункт для поточної подорожі, зберігає його (IndexedDB або localStorage) і перемальовує список
async function handleStopSubmit(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const tripId = currentTripId;
    const stop = {
        id: Date.now(),
        tripId,
        country: form.elements.country.value.trim(),
        city: form.elements.city.value.trim(),
        dateFrom: form.elements.dateFrom.value,
        dateTo: form.elements.dateTo.value,
        notes: form.elements.notes.value.trim()
    };

    if (stop.country === '' || stop.city === '') {
        showStopsMessage('Вкажіть країну та місто', true);
        return;
    }

    try {
        if (storageMode === 'indexeddb') {
            await addItem(stop);
            stops = await getAllItems();
        } else {
            stops.push(stop);
            saveToLocalStorage(stops);
        }

        if (!document.body.contains(stopsList)) {
            return;
        }

        renderStops(getTripStops(currentTripId));
        form.reset();
        showStopsMessage('', false);
    } catch (error) {
        console.error(error);
        showStopsMessage('Не вдалося зберегти пункт маршруту. Спробуйте ще раз.', true);
    }
}

// Обробник події click на кнопці «Видалити» (делегування на контейнер): видаляє пункт зі сховища й оновлює список
async function handleStopDelete(event) {
    const button = event.target.closest('.stop-card__delete');

    if (button === null) {
        return;
    }

    const id = Number(button.dataset.id);

    try {
        if (storageMode === 'indexeddb') {
            await deleteItem(id);
            stops = await getAllItems();
        } else {
            stops = stops.filter(stop => stop.id !== id);
            saveToLocalStorage(stops);
        }

        if (!document.body.contains(stopsList)) {
            return;
        }

        renderStops(getTripStops(currentTripId));
        showStopsMessage('', false);
    } catch (error) {
        console.error(error);
        showStopsMessage('Не вдалося видалити пункт маршруту. Спробуйте ще раз.', true);
    }
}

const ROUTE_SEGMENT_MS = 900;
const ROUTE_PADDING = 70;
const ROUTE_COLORS = {
    background: '#eaf6fb',
    grid: '#b8d4e0',
    line: '#0f766e',
    point: '#0b4f6c',
    start: '#1e7b4f',
    finish: '#c2410c',
    text: '#12303f',
    white: '#ffffff'
};

let routeCanvas = null;
let routeCtx = null;
let routePoints = [];
let routeStartTime = null;
let routeAnimationId = null;

// Повертає копію пунктів маршруту, відсортовану за датою початку (порядок відвідування)
function getSortedStops(list) {
    return [...list].sort((a, b) => a.dateFrom.localeCompare(b.dateFrom));
}

// Обчислює стабільне число від 0 до 1 за текстом, щоб точка міста завжди мала те саме положення на карті
function hashToUnit(text) {
    let hash = 0;

    for (const char of text) {
        hash = (hash * 31 + char.codePointAt(0)) % 100000;
    }

    return hash / 100000;
}

// Перетворює впорядковані пункти маршруту на точки Canvas: x розподіляється за порядком відвідування, y залежить від назви міста
function calcRoutePoints(sortedList) {
    const count = sortedList.length;
    const usableWidth = routeCanvas.width - 2 * ROUTE_PADDING;
    const usableHeight = routeCanvas.height - 2 * ROUTE_PADDING;

    return sortedList.map((stop, index) => ({
        stop,
        x: count === 1 ? routeCanvas.width / 2 : ROUTE_PADDING + (index * usableWidth) / (count - 1),
        y: ROUTE_PADDING + hashToUnit(`${stop.city}|${stop.country}`) * usableHeight
    }));
}

// Малює фон карти: суцільний колір і сітку з точок
function drawRouteBackground() {
    routeCtx.fillStyle = ROUTE_COLORS.background;
    routeCtx.fillRect(0, 0, routeCanvas.width, routeCanvas.height);

    routeCtx.fillStyle = ROUTE_COLORS.grid;

    for (let x = 20; x < routeCanvas.width; x += 40) {
        for (let y = 20; y < routeCanvas.height; y += 40) {
            routeCtx.fillRect(x, y, 2, 2);
        }
    }
}

// Малює підпис міста біля точки: над точкою для парних пунктів і під нею для непарних, із білим контуром для читабельності
function drawStopLabel(point, index) {
    const isAbove = index % 2 === 0;

    routeCtx.font = '600 14px "Open Sans", system-ui, sans-serif';
    routeCtx.textAlign = 'center';
    routeCtx.textBaseline = isAbove ? 'bottom' : 'top';

    const textWidth = routeCtx.measureText(point.stop.city).width;
    const labelX = Math.min(Math.max(point.x, textWidth / 2 + 8), routeCanvas.width - textWidth / 2 - 8);
    const labelY = isAbove ? point.y - 20 : point.y + 20;

    routeCtx.lineWidth = 4;
    routeCtx.strokeStyle = ROUTE_COLORS.white;
    routeCtx.strokeText(point.stop.city, labelX, labelY);

    routeCtx.fillStyle = ROUTE_COLORS.text;
    routeCtx.fillText(point.stop.city, labelX, labelY);
}

// Малює один кадр: очищає Canvas, фон, частину лінії маршруту до поточного прогресу, точки з номерами й рухомий маркер
function drawRouteFrame(points, progress) {
    routeCtx.clearRect(0, 0, routeCanvas.width, routeCanvas.height);
    drawRouteBackground();

    if (points.length === 0) {
        routeCtx.fillStyle = ROUTE_COLORS.text;
        routeCtx.font = '600 16px "Open Sans", system-ui, sans-serif';
        routeCtx.textAlign = 'center';
        routeCtx.textBaseline = 'middle';
        routeCtx.fillText('Додайте пункти маршруту, щоб побачити карту', routeCanvas.width / 2, routeCanvas.height / 2);
        return;
    }

    const lastIndex = Math.min(Math.floor(progress), points.length - 1);
    const fraction = progress - lastIndex;
    let head = points[lastIndex];

    if (lastIndex < points.length - 1) {
        const next = points[lastIndex + 1];
        head = {
            x: head.x + (next.x - head.x) * fraction,
            y: head.y + (next.y - head.y) * fraction
        };
    }

    if (points.length > 1) {
        routeCtx.beginPath();
        routeCtx.moveTo(points[0].x, points[0].y);

        for (let i = 1; i <= lastIndex; i++) {
            routeCtx.lineTo(points[i].x, points[i].y);
        }

        routeCtx.lineTo(head.x, head.y);
        routeCtx.lineWidth = 4;
        routeCtx.lineCap = 'round';
        routeCtx.lineJoin = 'round';
        routeCtx.strokeStyle = ROUTE_COLORS.line;
        routeCtx.stroke();
    }

    points.forEach((point, index) => {
        const reached = index <= lastIndex;
        let color = ROUTE_COLORS.point;

        if (index === 0) {
            color = ROUTE_COLORS.start;
        } else if (index === points.length - 1) {
            color = ROUTE_COLORS.finish;
        }

        routeCtx.beginPath();
        routeCtx.arc(point.x, point.y, reached ? 13 : 8, 0, Math.PI * 2);
        routeCtx.fillStyle = reached ? color : ROUTE_COLORS.white;
        routeCtx.fill();
        routeCtx.lineWidth = 3;
        routeCtx.strokeStyle = reached ? ROUTE_COLORS.white : ROUTE_COLORS.line;
        routeCtx.stroke();

        if (reached) {
            routeCtx.fillStyle = ROUTE_COLORS.white;
            routeCtx.font = '700 13px "Open Sans", system-ui, sans-serif';
            routeCtx.textAlign = 'center';
            routeCtx.textBaseline = 'middle';
            routeCtx.fillText(String(index + 1), point.x, point.y + 1);
            drawStopLabel(point, index);
        }
    });

    if (progress < points.length - 1) {
        routeCtx.save();
        routeCtx.translate(head.x, head.y);
        routeCtx.beginPath();
        routeCtx.arc(0, 0, 14 + 3 * Math.sin(progress * 12), 0, Math.PI * 2);
        routeCtx.lineWidth = 3;
        routeCtx.strokeStyle = ROUTE_COLORS.finish;
        routeCtx.stroke();
        routeCtx.restore();
    }
}

// Крок циклу анімації: оновлює прогрес за часом, малює кадр і планує наступний, поки маршрут не пройдено повністю
function animateRoute(timestamp) {
    if (routeStartTime === null) {
        routeStartTime = timestamp;
    }

    const segments = routePoints.length - 1;
    const progress = Math.min((timestamp - routeStartTime) / ROUTE_SEGMENT_MS, segments);

    drawRouteFrame(routePoints, progress);

    if (progress < segments) {
        routeAnimationId = requestAnimationFrame(animateRoute);
    } else {
        routeAnimationId = null;
    }
}

// Зупиняє цикл анімації карти, якщо він ще виконується
function stopRouteAnimation() {
    if (routeAnimationId !== null) {
        cancelAnimationFrame(routeAnimationId);
        routeAnimationId = null;
    }
}

// Запускає анімацію маршруту для переданих пунктів: зупиняє попередній цикл, перераховує точки й починає малювання заново
function startRouteAnimation(sortedList) {
    if (routeCtx === null) {
        return;
    }

    stopRouteAnimation();

    routePoints = calcRoutePoints(sortedList);
    routeStartTime = null;

    if (routePoints.length < 2) {
        drawRouteFrame(routePoints, 0);
        return;
    }

    routeAnimationId = requestAnimationFrame(animateRoute);
}

const COUNTRY_API_URL = '/api/countries';

let countryInput = null;
let countrySearchButton = null;
let countryRefreshButton = null;
let countryStatus = null;
let countryList = null;
let lastCountryQuery = '';

// Вмикає або вимикає стан завантаження: показує текст і блокує кнопки на час запиту
function setCountryLoading(isLoading) {
    countrySearchButton.disabled = isLoading;
    countryRefreshButton.disabled = isLoading;

    if (isLoading) {
        countryStatus.classList.remove('error');
        countryStatus.textContent = 'Завантаження…';
    }
}

// Виводить користувачу зрозуміле повідомлення про помилку в окремий елемент
function showCountryError(message) {
    countryStatus.textContent = message;
    countryStatus.classList.add('error');
}

/**
 * @typedef {Object} Country
 * @property {string} [cca2]
 * @property {{common: string}} name
 * @property {string[]} [capital]
 * @property {number} [population]
 * @property {{png: string}} flags
 */

/**
 * Виводить знайдені країни на сторінку: очищає контейнер і створює картку з прапором, назвою, столицею та населенням
 * @param {Country[]} list
 */
function renderCountries(list) {
    countryList.innerHTML = '';

    list.forEach(country => {
        const card = document.createElement('article');
        const flag = document.createElement('img');
        const body = document.createElement('div');
        const title = document.createElement('h3');
        const capital = document.createElement('p');
        const population = document.createElement('p');
        const code = document.createElement('p');

        const capitalText = Array.isArray(country.capital) && country.capital.length > 0
            ? country.capital.join(', ')
            : 'немає даних';

        const populationText = typeof country.population === 'number'
            ? `${country.population.toLocaleString('uk-UA')} осіб`
            : 'немає даних';

        card.classList.add('country-card');

        flag.classList.add('country-card__flag');
        flag.src = country.flags.png;
        flag.alt = `Прапор країни ${country.name.common}`;

        body.classList.add('country-card__body');

        title.textContent = country.name.common;
        code.textContent = `Код: ${country.cca2 || 'немає даних'}`;
        capital.textContent = `Столиця: ${capitalText}`;
        population.textContent = `Населення: ${populationText}`;

        body.append(title, code, capital, population);
        card.append(flag, body);
        countryList.append(card);
    });
}

// Виконує запит до локального сервера Node.js (/api/countries або /api/countries/:code), перевіряє статус і тип відповіді та повертає масив країн
async function fetchCountries(query) {
    const url = query === '' ? COUNTRY_API_URL : `${COUNTRY_API_URL}/${encodeURIComponent(query)}`;
    const response = await fetch(url);
    const isJson = (response.headers.get('Content-Type') || '').includes('application/json');

    if (!response.ok) {
        const error = new Error(`Сервер відповів кодом ${response.status}`);
        error.status = response.status;
        error.fromApi = isJson;
        throw error;
    }

    if (!isJson) {
        const error = new Error('Сервер повернув не JSON');
        error.status = response.status;
        error.fromApi = false;
        throw error;
    }

    const data = await response.json();
    const countries = Array.isArray(data) ? data : [data];

    if (countries.length === 0) {
        const error = new Error('Порожня відповідь сервера');
        error.status = 404;
        error.fromApi = true;
        throw error;
    }

    return countries;
}

// Асинхронно завантажує дані про країни з локального сервера (практична №14) і виводить їх на сторінку з обробкою помилок
async function loadCountry(query) {
    setCountryLoading(true);

    try {
        const countries = await fetchCountries(query);

        renderCountries(countries);
        countryStatus.textContent = `Знайдено країн: ${countries.length}`;
    } catch (error) {
        renderCountries([]);

        if (error.status === 404 && error.fromApi) {
            showCountryError('Країну не знайдено, перевірте написання');
        } else {
            showCountryError('Не вдалося завантажити дані. Запустіть локальний сервер (npm start у теці server) і спробуйте ще раз.');
        }

        console.error(error);
    } finally {
        setCountryLoading(false);
    }
}

// Повертає поточний шлях із частини адреси після символу # (наприклад, /trip/2) або «/», якщо ця частина порожня
function getCurrentPath() {
    return location.hash.slice(1) || '/';
}

// Клієнтська навігація: змінює хеш адреси (це викликає подію hashchange) або перемальовує сторінку, якщо шлях той самий
function navigate(path) {
    if (getCurrentPath() === path) {
        render();
    } else {
        location.hash = path;
    }
}

// Знаходить маршрут за шляхом: порівнює сегменти з патернами таблиці маршрутів і витягує значення параметрів (:id, :stopId)
function matchRoute(path) {
    const pathParts = path.split('/').filter(Boolean);

    for (const route of routes) {
        const routeParts = route.path.split('/').filter(Boolean);

        if (routeParts.length !== pathParts.length) {
            continue;
        }

        const params = {};
        const isMatch = routeParts.every((part, i) => {
            if (part.startsWith(':')) {
                params[part.slice(1)] = pathParts[i];
                return true;
            }

            return part === pathParts[i];
        });

        if (isMatch) {
            return { view: route.view, params };
        }
    }

    return null;
}

// Прибирає все, що належить попередній сторінці: зупиняє Vue-застосунок і анімацію карти, скидає посилання на її елементи
function cleanupPage() {
    if (currentApp !== null) {
        currentApp.unmount();
        currentApp = null;
    }

    stopRouteAnimation();
    routeCanvas = null;
    routeCtx = null;
    stopsList = null;
    stopsStatus = null;
    currentTripId = null;
}

// Підсвічує в меню посилання поточного розділу
function updateActiveNav(path) {
    document.querySelectorAll('.site-nav a').forEach(link => {
        const target = link.getAttribute('href').slice(1);
        const isActive = target === '/' ? path === '/' || path.startsWith('/trip') : path.startsWith(target);

        if (isActive) {
            link.setAttribute('aria-current', 'page');
        } else {
            link.removeAttribute('aria-current');
        }
    });
}

// Сторінка «Не знайдено»: пояснює проблему й веде на головну (клієнтська навігація через data-link)
function renderNotFoundPage(message) {
    const section = document.createElement('section');
    const title = document.createElement('h2');
    const text = document.createElement('p');
    const link = document.createElement('a');

    title.textContent = message;
    text.textContent = 'Перевірте адресу або поверніться до списку подорожей.';

    link.href = '#/';
    link.setAttribute('data-link', '');
    link.textContent = 'На головну';

    section.append(title, text, link);
    pageContainer.innerHTML = '';
    pageContainer.append(section);
    document.title = `${message} | Планувальник подорожей`;
}

// Сторінка «/»: список подорожей і форма додавання; повністю виводиться Vue-застосунком, який монтується в контейнер сторінки
function renderHomePage() {
    pageContainer.innerHTML = document.querySelector('#tpl-home').innerHTML;
    document.title = 'Мої подорожі | Планувальник подорожей';

    currentApp = Vue.createApp({
        components: { TripCard },
        data() {
            return {
                trips: store.trips,
                budgetLimit: 1000,
                minCostPerDay: 50,
                form: {
                    destination: '',
                    days: '',
                    budget: ''
                }
            };
        },
        computed: {
            costHint() {
                const days = Number(this.form.days);
                const budget = Number(this.form.budget);

                if (this.form.days === '' || this.form.budget === '' || days < 1 || budget < 0) {
                    return null;
                }

                const perDay = Math.round(budget / days);

                if (perDay < this.minCostPerDay) {
                    return {
                        text: `Бюджет на день: ${perDay} грн. Це менше за ${this.minCostPerDay} грн, сума може бути замалою`,
                        warning: true
                    };
                }

                return { text: `Бюджет на день: ${perDay} грн`, warning: false };
            }
        },
        methods: {
            // Обробляє подію select від компонента TripCard: переходить на сторінку маршруту обраної подорожі
            openTrip(id) {
                navigate(`/trip/${id}`);
            },
            // Скидає власне повідомлення про помилку на полі напрямку під час введення
            clearDestinationError() {
                this.$refs.destinationInput.setCustomValidity('');
            },
            // Обробляє надсилання форми: перевіряє напрямок, додає подорож у реактивний масив, зберігає його в localStorage та очищає поля
            addTrip() {
                const destination = this.form.destination.trim();

                if (destination === '') {
                    const input = this.$refs.destinationInput;
                    input.setCustomValidity('Вкажіть назву напрямку');
                    input.reportValidity();
                    return;
                }

                const nextId = Math.max(...this.trips.map(trip => trip.id)) + 1;

                this.trips.push({
                    id: nextId,
                    destination,
                    days: this.form.days,
                    budget: this.form.budget,
                    dates: 'Дати уточнюються',
                    status: 'planned',
                    image: '',
                    imageAlt: '',
                    description: 'Опис ще не додано'
                });

                saveTrips(this.trips);

                this.form.destination = '';
                this.form.days = '';
                this.form.budget = '';
            }
        }
    });

    currentApp.mount(pageContainer);
}

// Виводить деталі подорожі на сторінці маршруту: зображення, статус, дати, тривалість, бюджет і опис
function renderTripDetails(trip) {
    const content = pageContainer.querySelector('#trip-details-content');
    const statusRow = document.createElement('p');

    pageContainer.querySelector('#trip-title').textContent = trip.destination;

    if (trip.image) {
        const image = document.createElement('img');
        image.src = trip.image;
        image.alt = trip.imageAlt;
        content.append(image);
    }

    statusRow.append(createStatusBadge(trip.status));

    content.append(
        statusRow,
        createDetailRow('Дати:', trip.dates),
        createDetailRow('Тривалість:', `${trip.days} днів`),
        createDetailRow('Бюджет:', `${trip.budget} грн`),
        createDetailRow('Вартість на день:', `${Math.round(trip.budget / trip.days)} грн`),
        createDetailRow('Опис:', trip.description)
    );
}

// Сторінка «/trip/:id»: деталі подорожі та її пункти маршруту (форма, карта маршруту на Canvas, список зі сховища)
function renderTripPage(params) {
    const tripId = Number(params.id);
    const trip = store.trips.find(item => item.id === tripId);

    if (trip === undefined) {
        renderNotFoundPage('Подорож не знайдено');
        return;
    }

    pageContainer.innerHTML = document.querySelector('#tpl-trip').innerHTML;
    document.title = `${trip.destination} | Планувальник подорожей`;
    currentTripId = tripId;

    renderTripDetails(trip);

    const form = pageContainer.querySelector('#stop-form');

    stopsList = pageContainer.querySelector('#stops-list');
    stopsStatus = pageContainer.querySelector('#stops-status');
    routeCanvas = pageContainer.querySelector('#route-canvas');
    routeCtx = routeCanvas.getContext('2d');

    form.addEventListener('submit', handleStopSubmit);
    form.elements.dateFrom.addEventListener('input', () => validateStopDates(form));
    form.elements.dateTo.addEventListener('input', () => validateStopDates(form));
    stopsList.addEventListener('click', handleStopDelete);
    pageContainer.querySelector('#route-replay-button').addEventListener('click', () => {
        startRouteAnimation(getSortedStops(getTripStops(tripId)));
    });

    if (storageMode === 'localstorage') {
        showStopsMessage('IndexedDB недоступна (можливо, приватний режим). Пункти зберігаються тимчасово в localStorage.', true);
    }

    renderStops(getTripStops(tripId));
}

// Сторінка «/trip/:id/stop/:stopId»: деталі одного пункту маршруту, який належить обраній подорожі
function renderStopPage(params) {
    const tripId = Number(params.id);
    const stopId = Number(params.stopId);
    const trip = store.trips.find(item => item.id === tripId);
    const stop = stops.find(item => item.id === stopId && item.tripId === tripId);

    if (trip === undefined) {
        renderNotFoundPage('Подорож не знайдено');
        return;
    }

    if (stop === undefined) {
        renderNotFoundPage('Пункт маршруту не знайдено');
        return;
    }

    pageContainer.innerHTML = document.querySelector('#tpl-stop').innerHTML;
    document.title = `${stop.city} | Планувальник подорожей`;

    pageContainer.querySelector('#stop-back-link').href = `#/trip/${tripId}`;
    pageContainer.querySelector('#stop-title').textContent = `${stop.city}, ${stop.country}`;

    pageContainer.querySelector('#stop-details-content').append(
        createDetailRow('Подорож:', trip.destination),
        createDetailRow('Країна:', stop.country),
        createDetailRow('Місто:', stop.city),
        createDetailRow('Дати:', `${formatStopDate(stop.dateFrom)} – ${formatStopDate(stop.dateTo)}`),
        createDetailRow('Нотатки:', stop.notes || 'немає')
    );
}

// Сторінка «/country»: список країн і пошук за кодом через локальний сервер Node.js (практична №14)
function renderCountryPage() {
    pageContainer.innerHTML = document.querySelector('#tpl-country').innerHTML;
    document.title = 'Країна | Планувальник подорожей';

    const form = pageContainer.querySelector('#country-form');

    countryInput = pageContainer.querySelector('#country-input');
    countrySearchButton = pageContainer.querySelector('#country-search-button');
    countryRefreshButton = pageContainer.querySelector('#country-refresh-button');
    countryStatus = pageContainer.querySelector('#country-status');
    countryList = pageContainer.querySelector('#country-list');

    countryInput.value = lastCountryQuery;

    form.addEventListener('submit', event => {
        event.preventDefault();

        lastCountryQuery = countryInput.value.trim();
        void loadCountry(lastCountryQuery);
    });

    countryRefreshButton.addEventListener('click', () => {
        void loadCountry(lastCountryQuery);
    });

    void loadCountry(lastCountryQuery);
}

// Таблиця маршрутів застосунку: шлях (патерн із параметрами :id та :stopId) і view-функція, що виводить сторінку в контейнер
const routes = [
    { path: '/', view: renderHomePage },
    { path: '/trip/:id', view: renderTripPage },
    { path: '/trip/:id/stop/:stopId', view: renderStopPage },
    { path: '/country', view: renderCountryPage }
];

// Головна функція роутера: визначає поточний шлях, прибирає попередню сторінку та викликає view-функцію знайденого маршруту (або сторінку 404)
function render() {
    const path = getCurrentPath();
    const match = matchRoute(path);

    cleanupPage();
    window.scrollTo(0, 0);

    if (match === null) {
        renderNotFoundPage('Сторінку не знайдено');
    } else {
        match.view(match.params);
    }

    updateActiveNav(path);
}

// Перехоплює клацання по посиланнях із data-link і замінює звичайний перехід клієнтською навігацією
document.addEventListener('click', event => {
    const link = event.target.closest('a[data-link]');

    if (link === null) {
        return;
    }

    event.preventDefault();
    navigate(link.getAttribute('href').slice(1));
});

// Запуск застосунку: завантажує дані зі сховищ, підписується на подію hashchange (кнопки «назад» і «вперед») і виводить першу сторінку
async function startApp() {
    pageContainer.innerHTML = '<p class="page-message">Завантаження…</p>';

    await initStops();

    window.addEventListener('hashchange', render);
    render();
}

void startApp();