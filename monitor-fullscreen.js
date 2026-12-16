if (new URLSearchParams(location.search).get('view') === 'monitor') {
  const button = document.querySelector('#monitorFullscreen');
  const root = document.documentElement;
  const requestFullscreen = root.requestFullscreen || root.webkitRequestFullscreen;
  if (requestFullscreen) {
    const updateButton = () => {
      button.hidden = !!(document.fullscreenElement || document.webkitFullscreenElement);
    };
    button.addEventListener('click', () => {
      try {
        const result = requestFullscreen.call(root);
        if (result && result.catch) result.catch(() => { button.textContent = '전체화면을 켤 수 없습니다. 다시 시도'; });
      } catch {
        button.textContent = '전체화면을 켤 수 없습니다. 다시 시도';
      }
    });
    document.addEventListener('fullscreenchange', updateButton);
    document.addEventListener('webkitfullscreenchange', updateButton);
    updateButton();
  }
}
