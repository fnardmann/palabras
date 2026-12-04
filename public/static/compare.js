'use strict';

const $ = id => document.getElementById(id);
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recorder, recognition, stream, chunks = [], timeout, clipURL, busy = false;
let whisperPromise;

function message(text, error = false) {
  $('status').textContent = text;
  $('status').classList.toggle('error', error);
}
function showMatch(id) {
  const expected = $('expected').value.trim().normalize('NFC').toLocaleLowerCase();
  const value = $(id).textContent.trim().normalize('NFC').toLocaleLowerCase();
  const marker = $(id + '-match');
  const comparable = value && !['–', 'hört zu …', 'nicht verfügbar', 'keine sprache erkannt'].includes(value) && !value.startsWith('fehler:');
  marker.textContent = expected && comparable ? (value.replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim() === expected.replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim() ? '✓ Entspricht deiner Angabe' : 'Anders als deine Angabe') : '';
  marker.classList.toggle('match', marker.textContent.startsWith('✓'));
}
function result(id, text) { $(id).textContent = text || 'Keine Sprache erkannt'; showMatch(id); }
function resetButtons() { busy = false; $('start').disabled = false; $('stop').disabled = true; }
function releaseMic() { stream?.getTracks().forEach(track => track.stop()); stream = null; }

async function loadWhisper() {
  if (!whisperPromise) whisperPromise = (async () => {
    $('whisper-status').textContent = 'Modell wird geladen; der erste Versuch kann etwas dauern …';
    const { pipeline } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1');
    return pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', { device: 'wasm', dtype: 'q8' });
  })().catch(error => { whisperPromise = null; throw error; });
  return whisperPromise;
}

async function samplesAt16k(blob) {
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const length = Math.ceil(decoded.duration * 16000);
    if (!length) throw Error('Die Aufnahme ist leer.');
    const offline = new OfflineAudioContext(1, length, 16000);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const rendered = await offline.startRendering();
    return rendered.getChannelData(0);
  } finally { await context.close(); }
}

function startBrowserRecognition(locale) {
  if (!Recognition) {
    result('browser', 'In diesem Browser nicht verfügbar');
    return;
  }
  recognition = new Recognition();
  recognition.lang = locale;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 5;
  recognition.onresult = event => {
    const entries = [...event.results];
    const text = entries.map(item => item[0]?.transcript?.trim()).filter(Boolean).join(' ');
    if (text) result('browser', text);
    const last = entries.find(item => item.isFinal);
    if (last) {
      const options = [...last].slice(1).map(item => item.transcript?.trim()).filter(Boolean);
      $('alternatives').textContent = options.length ? 'Weitere Vorschläge: ' + options.join(' · ') : '';
    }
  };
  recognition.onerror = event => {
    if ($('browser').textContent === 'Hört zu …') result('browser', 'Fehler: ' + event.error);
  };
  recognition.onend = () => {
    recognition = null;
    if (recorder?.state === 'recording') {
      // The browser often closes after a short word. Stop the shared recording too.
      clearTimeout(timeout);
      timeout = setTimeout(stop, 450);
    }
  };
  try { recognition.start(); } catch (error) { recognition = null; result('browser', 'Fehler: ' + error.message); }
}

async function processRecording(blob, locale) {
  if (clipURL) URL.revokeObjectURL(clipURL);
  clipURL = URL.createObjectURL(blob);
  $('audio').src = clipURL;
  $('playback').hidden = false;
  if ($('browser').textContent === 'Hört zu …') result('browser', 'Keine Sprache erkannt');
  try {
    $('whisper-status').textContent = 'Audio wird auf diesem Gerät ausgewertet …';
    const [transcriber, audio] = await Promise.all([loadWhisper(), samplesAt16k(blob)]);
    const transcript = await transcriber(audio, {
      language: locale.startsWith('es') ? 'spanish' : 'german',
      task: 'transcribe',
      max_new_tokens: 64,
    });
    result('whisper', transcript.text?.trim());
    $('whisper-status').textContent = 'Auf deinem Gerät transkribiert.';
    message('Vergleich fertig. Du kannst direkt das nächste Wort aufnehmen.');
  } catch (error) {
    result('whisper', 'Nicht verfügbar');
    $('whisper-status').textContent = 'Modell konnte nicht geladen oder Audio nicht verarbeitet werden: ' + error.message;
    message('Browser-Ergebnis verfügbar; Whisper ist auf diesem Gerät fehlgeschlagen.', true);
  } finally { resetButtons(); }
}

function stop() {
  clearTimeout(timeout);
  $('stop').disabled = true;
  if (recognition) { const current = recognition; recognition = null; try { current.stop(); } catch {} }
  if (recorder?.state === 'recording') {
    message('Aufnahme beendet. Transkriptionen werden erstellt …');
    recorder.stop();
  }
}

$('start').onclick = async () => {
  if (busy) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    message('Aufnahme wird in diesem Browser nicht unterstützt. Versuche Chrome auf Android.', true);
    return;
  }
  busy = true;
  $('start').disabled = true;
  $('browser').textContent = Recognition ? 'Hört zu …' : 'Nicht verfügbar';
  $('whisper').textContent = 'Wartet auf Aufnahme …';
  $('alternatives').textContent = '';
  $('whisper-status').textContent = 'Aufnahme läuft …';
  const locale = $('locale').value;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onerror = event => { message('Aufnahmefehler: ' + (event.error?.message || 'unbekannt'), true); releaseMic(); resetButtons(); };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: recorder.mimeType });
      recorder = null;
      releaseMic();
      processRecording(blob, locale);
    };
    recorder.start();
    startBrowserRecognition(locale);
    $('stop').disabled = false;
    message('Jetzt sprechen. Die Aufnahme endet automatisch oder mit „Aufnahme beenden“.');
    timeout = setTimeout(stop, 10000);
  } catch (error) {
    releaseMic();
    message('Mikrofon konnte nicht gestartet werden: ' + error.message, true);
    resetButtons();
  }
};
$('stop').onclick = stop;
$('expected').addEventListener('input', () => { showMatch('browser'); showMatch('whisper'); });
window.addEventListener('pagehide', () => {
  clearTimeout(timeout);
  if (recognition) try { recognition.abort(); } catch {}
  if (recorder?.state === 'recording') recorder.stop();
  releaseMic();
  if (clipURL) URL.revokeObjectURL(clipURL);
});
