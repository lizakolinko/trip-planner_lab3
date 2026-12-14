const path = require('path');
const express = require('express');
const countries = require('./data/countries.json');

const app = express();
const PORT = process.env.PORT || 3000;
const CLIENT_DIR = path.join(__dirname, '..');

// Закриває доступ до службових папок сервера, бо клієнтські файли роздаються з кореня проєкту
app.use((req, res, next) => {
    if (/^\/(server|node_modules)(\/|$)/i.test(req.path)) {
        res.status(404).json({ error: 'Не знайдено' });
        return;
    }

    next();
});

// Ендпоінт списку: повертає всі країни локального набору у форматі JSON
app.get('/api/countries', (req, res) => {
    res.json(countries);
});

// Ендпоінт деталей: шукає країну за двобуквеним або трибуквеним кодом (регістр не важливий) і повертає її або 404 з JSON-повідомленням
app.get('/api/countries/:code', (req, res) => {
    const code = req.params.code.toUpperCase();
    const country = countries.find(item => item.cca2 === code || item.cca3 === code);

    if (!country) {
        res.status(404).json({ error: 'Країну не знайдено' });
        return;
    }

    res.json(country);
});

// Невідомі шляхи всередині /api повертають 404 з JSON, а не порожню відповідь
app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Шлях не знайдено' });
});

// Роздає статичні файли застосунку (index.html, css, script.js, assets) із кореня проєкту, тому API й клієнт працюють в одному origin
app.use(express.static(CLIENT_DIR));

// Усе, що не знайдено серед файлів, отримує 404 з JSON-повідомленням
app.use((req, res) => {
    res.status(404).json({ error: 'Не знайдено' });
});

app.listen(PORT, () => {
    console.log(`Сервер запущено на http://localhost:${PORT}`);
});