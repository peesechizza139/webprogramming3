/* 울트라마린 모집 포스터 — 로컬 jQuery, 외부 요청 없음. */
$(function () {
  'use strict';
  var $poster = $('#poster');
  var $button = $('#oath-button');
  var button = $button[0];
  var $transmission = $('#transmission');
  var $targets = $('.scan-target');
  var $readout = $('#scan-readout');
  var $scan = $('#armour-scan');
  var $scanTitle = $('#scan-title');
  var $scanDescription = $('#scan-description');
  var $oathLabel = $('#oath-button-label');
  var $oathEnglish = $('#oath-button-english');
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var sworn = false;
  // CSS owns the hold duration (milliseconds), shared with the completion timer.
  var holdDuration = parseFloat(window.getComputedStyle($poster[0]).getPropertyValue('--oath-duration')) || 1600;
  var holdSource = null;
  var activePointer = null;
  var activeKey = null;
  var holdTimer = null;
  var transmissionTimer = null;
  var messageIndex = 0;
  var characterIndex = 0;
  var messages = ['RECRUITMENT PROTOCOL ONLINE', 'MACRAGGE VOX CHANNEL / CONNECTED', 'DISCIPLINE. HONOR. LOYALTY.', 'THE SONS OF ULTRAMAR AWAIT YOU.'];

  // 고정 QHD 좌표를 화면에 맞춰 균일하게 축소합니다.
  function fitPoster() {
    document.documentElement.style.setProperty('--scale', Math.min(window.innerWidth / 2560, window.innerHeight / 1440));
  }
  fitPoster();
  $(window).on('resize', function () { cancelHold(); fitPoster(); });

  // Stop transmission timers when the page is hidden or motion is reduced.
  function isMotionPaused() {
    return reducedMotion.matches || document.hidden;
  }
  function stopTransmission() {
    window.clearTimeout(transmissionTimer);
    transmissionTimer = null;
  }
  function queueNextMessage() {
    transmissionTimer = window.setTimeout(function () {
      messageIndex = (messageIndex + 1) % messages.length;
      characterIndex = 0;
      typeNext();
    }, 4300);
  }

  function typeNext() {
    if (isMotionPaused()) return;
    var text = messages[messageIndex];
    characterIndex += 1;
    $transmission.text(text.slice(0, characterIndex));
    if (characterIndex >= text.length) {
      queueNextMessage();
    } else {
      transmissionTimer = window.setTimeout(typeNext, 48);
    }
  }
  function updateMotion() {
    stopTransmission();
    var paused = isMotionPaused();
    $poster.toggleClass('motion-paused', paused);
    if (paused) $transmission.text(messages[messageIndex]);
    else {
      characterIndex = messages[messageIndex].length;
      queueNextMessage();
    }
  }
  reducedMotion.addEventListener('change', updateMotion);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) cancelHold();
    updateMotion();
  });
  updateMotion();

  // 장비 탐색: 마우스를 올리거나 키보드로 선택한 동안만 표시합니다.
  var kits = {
    helmet: ['전술 바이저', '어둠 속에서도 목표를 포착한다. 전장의 위협을 식별하고 분대와 시야를 공유한다.'],
    chest: ['파워 아머', '전사의 움직임을 증폭하는 장갑. 제국의 최전선에서 흔들림 없는 방벽이 된다.'],
    shoulder: ['군단 표식', '울트라마린의 오메가. 규율과 명예를 계승한 전사의 소속과 충성을 증명한다.']
  };
  var hoveredKit = null;
  var focusedKit = null;
  function renderScan() {
    var kit = hoveredKit || focusedKit;
    $poster.toggleClass('scan-active', Boolean(kit));
    $readout.prop('hidden', !kit);
    if (!kit) return;
    $scan.attr('data-kit', kit);
    $scanTitle.text(kits[kit][0]);
    $scanDescription.text(kits[kit][1]);
  }
  $targets.on('mouseenter', function () { hoveredKit = this.getAttribute('data-kit'); renderScan(); });
  $targets.on('mouseleave', function () { hoveredKit = null; renderScan(); });
  $targets.on('focus', function () { focusedKit = this.getAttribute('data-kit'); renderScan(); });
  $targets.on('blur', function () { focusedKit = null; renderScan(); });
  $targets.on('pointerdown', function (event) {
    // 클릭으로 포커스가 남아 설명이 고정되는 것을 방지합니다.
    event.preventDefault();
    focusedKit = null;
    renderScan();
  });
  $(document).on('keydown', function (event) {
    if (event.key === 'Escape') { hoveredKit = focusedKit = null; renderScan(); }
  });

  // One cancellable timer; CSS handles visual progress.
  function releaseHold() {
    window.clearTimeout(holdTimer);
    holdTimer = null;
    holdSource = null;
    activeKey = null;
    var pointer = activePointer;
    activePointer = null;
    $button.removeClass('holding').removeAttr('aria-busy');
    $poster.removeClass('oath-charging');
    if (pointer !== null && button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer);
  }

  function cancelHold() {
    if (!holdSource) return;
    releaseHold();
    $oathLabel.text('충성 서약');
    $oathEnglish.text('HOLD TO TAKE THE OATH');
  }

  function completeOath() {
    if (sworn) return;
    sworn = true;
    releaseHold();
    $poster.addClass('sworn');
    $oathLabel.text('서약 완료');
    $oathEnglish.text('OATH RECORDED / XIII LEGION');
    $button.attr('aria-label', '서약 완료').prop('disabled', true);
    $('#oath-note').html('그대의 충성이 기록되었다.<br /><strong>마크라그와 제국을 위하여.</strong>');
    $('#oath-status').text('서약 완료. 그대의 충성이 기록되었다.');
    messages = ['OATH VERIFIED / INDUCTION ACCEPTED', 'WE MARCH FOR MACRAGGE.', 'DISCIPLINE. HONOR. LOYALTY.'];
    messageIndex = 0;
    $transmission.text(messages[0]);
    updateMotion();
  }

  function beginHold(source) {
    if (sworn || holdSource) return false;
    holdSource = source;
    $button.addClass('holding').attr('aria-busy', 'true');
    $poster.addClass('oath-charging');
    $oathLabel.text('충성 서약 중');
    $oathEnglish.text('PLEDGING ALLEGIANCE');
    holdTimer = window.setTimeout(function () {
      if (holdSource && !document.hidden) completeOath();
      else cancelHold();
    }, holdDuration);
    return true;
  }

  button.addEventListener('pointerdown', function (event) {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    if (!beginHold('pointer')) return;
    activePointer = event.pointerId;
    button.focus({ preventScroll: true });
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener('pointermove', function (event) {
    if (holdSource !== 'pointer' || event.pointerId !== activePointer) return;
    var bounds = button.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) cancelHold();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (name) {
    button.addEventListener(name, function (event) {
      if (holdSource === 'pointer' && event.pointerId === activePointer) cancelHold();
    });
  });
  button.addEventListener('contextmenu', function (event) { event.preventDefault(); });
  button.addEventListener('click', function (event) { event.preventDefault(); });
  button.addEventListener('keydown', function (event) {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat && beginHold('keyboard')) activeKey = event.key;
  });
  button.addEventListener('keyup', function (event) {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (holdSource === 'keyboard' && event.key === activeKey) cancelHold();
  });
  button.addEventListener('blur', cancelHold);
  window.addEventListener('blur', cancelHold);
});
