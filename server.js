// server.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public')); // Папка для клиентских файлов

const players = {};
const drawingHistory = []; // История линий доски

// Генерация номера автомобиля
function generateLicensePlate() {
    const letters = "АВЕКМНОРСТУХ";
    const getRandomLetter = () => letters[Math.floor(Math.random() * letters.length)];
    const digits = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    const region = Math.floor(Math.random() * 99 + 1).toString().padStart(2, '0');
    return `${getRandomLetter()}${digits}${getRandomLetter()}${getRandomLetter()} ${region}rus`.toLowerCase();
}

io.on('connection', (socket) => {
    // Создаем нового игрока
    players[socket.id] = {
        x: 400 + Math.random() * 50 - 25,
        y: 300 + Math.random() * 50 - 25,
        nickname: generateLicensePlate(),
        message: null
    };

    // Отправляем новичку текущее состояние
    socket.emit('init', { id: socket.id, players, drawingHistory });
    // Оповещаем остальных
    socket.broadcast.emit('playerJoined', { id: socket.id, player: players[socket.id] });

    // Движение
    socket.on('move', (pos) => {
        if (players[socket.id]) {
            players[socket.id].x = pos.x;
            players[socket.id].y = pos.y;
            io.emit('playerMoved', { id: socket.id, x: pos.x, y: pos.y });
        }
    });

    // Сообщения чата (облачка)
    socket.on('chat', (text) => {
        if (players[socket.id]) {
            players[socket.id].message = text;
            io.emit('playerChat', { id: socket.id, text: text });
            
            // Сбрасываем сообщение через 3 секунды
            setTimeout(() => {
                if (players[socket.id] && players[socket.id].message === text) {
                    players[socket.id].message = null;
                    io.emit('playerChat', { id: socket.id, text: null });
                }
            }, 3000);
        }
    });

    // Рисование
    socket.on('draw', (data) => {
        drawingHistory.push(data);
        socket.broadcast.emit('draw', data);
    });

    // Отключение
    socket.on('disconnect', () => {
        delete players[socket.id];
        io.emit('playerLeft', socket.id);
    });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log(`Сервер запущен на порту ${PORT}`);
});