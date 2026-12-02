// 공연 후 스냅·영상 팝업 (<dialog id="replay">, src/_replay.html.j2).
// - 버튼(data-replay-open, href="#replay")을 누르면 showModal. 주소에 #replay를 쌓아서 뒤로가기로 닫힌다.
// - #replay 주소로 들어오면 바로 연다 (공유 링크). 닫으면 #replay를 지운다.
// - 영상은 썸네일을 누를 때만 youtube-nocookie iframe으로 바꾼다. 다른 영상을 틀거나 팝업을 닫으면 썸네일로 되돌린다(재생 멈춤).
// - GoatCounter: 팝업 열기는 버튼의 data-goatcounter-click(replay-hero/sticky/bottom), 공유 링크로 열린 건 replay-link,
//   영상 재생은 video-1~3.
const HASH = '#replay';

export function initReplay() {
  const dlg = document.getElementById('replay');
  if (!dlg || typeof dlg.showModal !== 'function') return;   // 옛 브라우저: :target CSS로 보인다
  const root = document.documentElement;
  let pushed = false;
  let opener = null;

  const count = (path, title) => window.goatcounter?.count?.({ path, title, event: true });

  function open(fromLink) {
    if (dlg.open) return;
    dlg.showModal();
    root.classList.add('is-replay');
    dlg.querySelector('.replay__scroll').scrollTop = 0;
    dlg.querySelector('.replay__close').focus({ preventScroll: true });
    if (!fromLink) {
      history.pushState({ replay: 1 }, '', HASH);
      pushed = true;
    }
  }

  dlg.addEventListener('close', () => {
    root.classList.remove('is-replay');
    resetVideos();
    if (pushed) {
      pushed = false;
      if (location.hash === HASH) history.back();
    } else if (location.hash === HASH) {
      history.replaceState(history.state, '', location.pathname + location.search);
    }
    opener?.focus({ preventScroll: true });
    opener = null;
  });

  // 뒤로가기 → 닫기
  window.addEventListener('popstate', () => {
    if (dlg.open && location.hash !== HASH) {
      pushed = false;
      dlg.close();
    }
  });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-replay-open]');
    if (!btn) return;
    e.preventDefault();
    opener = btn;
    open(false);
  });
  dlg.querySelector('[data-replay-close]')?.addEventListener('click', (e) => {
    e.preventDefault();
    dlg.close();
  });
  // 패널 바깥(어두운 바탕)을 누르면 닫기
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });

  // 영상
  const frames = [...dlg.querySelectorAll('.clip__frame')];
  const thumbs = new Map(frames.map((f) => [f, f.innerHTML]));
  function resetVideos(except) {
    for (const f of frames) if (f !== except && f.querySelector('iframe')) f.innerHTML = thumbs.get(f);
  }
  dlg.addEventListener('click', (e) => {
    const a = e.target.closest('[data-video]');
    if (!a) return;
    e.preventDefault();
    const frame = a.closest('.clip__frame');
    resetVideos(frame);
    const id = encodeURIComponent(a.dataset.video);
    const ifr = document.createElement('iframe');
    ifr.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`;
    ifr.title = a.textContent.trim();
    ifr.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    ifr.allowFullscreen = true;
    frame.replaceChildren(ifr);
    count(`video-${a.dataset.videoN}`, `${a.dataset.videoN}부 영상 재생`);
  });

  initShots(dlg);

  if (location.hash === HASH) {
    open(true);
    count('replay-link', '스냅·영상 링크로 열기');
  }
}

// 단체사진 넘기기: 이전/다음 버튼과 "n / 전체"
function initShots(dlg) {
  const box = dlg.querySelector('[data-shots]');
  const track = box?.querySelector('.shots__track');
  const items = track ? [...track.children] : [];
  if (items.length < 2) return;
  const now = box.querySelector('[data-shots-now]');
  const [prev, next] = box.querySelectorAll('[data-shots-step]');
  let index = 0;

  const update = () => {
    now.textContent = index + 1;
    prev.disabled = index === 0;
    next.disabled = index === items.length - 1;
  };
  const go = (i) => {
    index = Math.max(0, Math.min(items.length - 1, i));
    track.scrollTo({ left: items[index].offsetLeft - items[0].offsetLeft, behavior: 'smooth' });
    update();
  };
  prev.addEventListener('click', () => go(index - 1));
  next.addEventListener('click', () => go(index + 1));

  let raf = 0;
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const x = track.scrollLeft;
      let best = 0;
      items.forEach((it, i) => {
        if (Math.abs(it.offsetLeft - items[0].offsetLeft - x) < Math.abs(items[best].offsetLeft - items[0].offsetLeft - x)) best = i;
      });
      if (best !== index) { index = best; update(); }
    });
  }, { passive: true });
  update();
  box.dataset.ready = '';   // 이전/다음 버튼은 JS가 있을 때만 보인다
}
