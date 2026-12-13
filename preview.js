(() => {
  const dialog = document.querySelector('#preview');
  if (!dialog.showModal) return;

  const image = dialog.querySelector('img');
  const title = dialog.querySelector('h2');
  const fullSize = dialog.querySelector('a');
  for (const link of document.querySelectorAll('.evidence a')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      title.textContent = link.closest('article').querySelector('h3').textContent;
      image.alt = link.querySelector('img').alt;
      image.src = fullSize.href = link.href;
      dialog.showModal();
    });
  }
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
})();
