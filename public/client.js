const socket = io();
const username = localStorage.getItem('username');
if (!username) window.location.href = '/';

socket.emit('join', username);

const form = document.getElementById('form');
const input = document.getElementById('input');
const messages = document.getElementById('messages');
const typingDiv = document.getElementById('typing');

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (input.value.trim() !== '') {
    socket.emit('chatMessage', { sender: username, content: input.value });
    input.value = '';
  }
});

socket.on('chatMessage', (msg) => {
  const item = document.createElement('li');
  item.textContent = `${msg.sender}: ${msg.content}`;
  messages.appendChild(item);
});

socket.on('privateMessage', (msg) => {
  const item = document.createElement('li');
  item.textContent = `(Private) ${msg.sender}: ${msg.content}`;
  item.style.color = 'yellow';
  messages.appendChild(item);
});

socket.on('loadMessages', (msgs) => {
  msgs.forEach((msg) => {
    const item = document.createElement('li');
    item.textContent = `${msg.sender}: ${msg.content}`;
    messages.appendChild(item);
  });
});

input.addEventListener('input', () => {
  socket.emit('typing', username);
});

socket.on('typing', (user) => {
  typingDiv.textContent = `${user} is typing...`;
  setTimeout(() => typingDiv.textContent = '', 2000);
});

socket.on('onlineUsers', (users) => {
  document.getElementById('users').innerHTML = users.join('<br>');
});
