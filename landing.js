// The landing page: the figure turns and comes apart into the three views, and
// the drop zone takes a file and says plainly that reading one is not built yet.

import './hero.js';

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
