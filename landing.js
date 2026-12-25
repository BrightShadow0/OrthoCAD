// The landing page: a drawing surface, and a loupe that follows the pointer
// across it. Hairline draws the figure; the drop zone takes a file and says
// plainly that reading one is not built yet.

import { loupe } from './vendor-hairline.js';

const figure = document.getElementById('figure');
if (figure) {
  loupe(figure, { intensity: 0.6, theme: 'dark', play: true });
}

const drop = document.getElementById('drop');
const note = document.getElementById('drop-note');
const REST = 'Reading a drawing is the next build. This one takes numbers.';

if (drop) {
  ['dragenter', 'dragover'].forEach((type) => {
    drop.addEventListener(type, (e) => {
      e.preventDefault();
      drop.classList.add('over');
    });
  });
  ['dragleave', 'drop'].forEach((type) => {
    drop.addEventListener(type, (e) => {
      e.preventDefault();
      drop.classList.remove('over');
    });
  });
  drop.addEventListener('drop', (e) => {
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    note.textContent = file
      ? `${file.name} was not read. Reading a drawing is the next build. Type the numbers instead.`
      : REST;
  });
}
