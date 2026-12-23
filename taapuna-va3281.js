const photoDialog = document.querySelector('#taapuna-photos');
const photos = [...document.querySelectorAll('.taapuna-gallery a')];
let currentPhoto = 0;

function showPhoto(index) {
  currentPhoto = (index + photos.length) % photos.length;
  const link = photos[currentPhoto];
  const image = photoDialog.querySelector('img');
  image.src = link.href;
  image.alt = link.querySelector('img').alt;
  photoDialog.querySelector('[aria-live]').textContent =
    (currentPhoto + 1) + ' / ' + photos.length + ' · ' + image.alt;
}

photos.forEach((photo, index) => photo.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  showPhoto(index);
  photoDialog.showModal();
}));

photoDialog.querySelectorAll('[data-step]').forEach(button => {
  button.addEventListener('click', () => showPhoto(currentPhoto + Number(button.dataset.step)));
});
photoDialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    showPhoto(currentPhoto + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});
