import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { availableTargets, compressionCandidates, convertFile, extension } from './conversions.js';

const formats = [
  { id: 'png', label: 'PNG' }, { id: 'jpg', label: 'JPG' }, { id: 'pdf', label: 'PDF' },
  { id: 'webp', label: 'WebP' }, { id: 'csv', label: 'CSV' }, { id: 'json', label: 'JSON' },
  { id: 'txt', label: 'TXT' }, { id: 'avif', label: 'AVIF' }, { id: 'bmp', label: 'BMP' },
  { id: 'ico', label: 'ICO' }, { id: 'svg', label: 'SVG' }, { id: 'md', label: 'Markdown' },
  { id: 'rtf', label: 'RTF' }, { id: 'html', label: 'HTML' }, { id: 'xml', label: 'XML' },
  { id: 'yaml', label: 'YAML' }, { id: 'ini', label: 'INI' }, { id: 'log', label: 'LOG' },
];
const transition = { duration: .22, ease: [0.22, .75, .25, 1] };
const contactEmail = 'elitexofficials@gmail.com';
const githubProfile = 'https://github.com/amanrawat162006-eng';

function fileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1600);
}

function DocumentIcon({ size = 34 }) {
  return <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M9 3.8h9.2l6 6V27a1.3 1.3 0 0 1-1.3 1.3H9A1.3 1.3 0 0 1 7.7 27V5.1A1.3 1.3 0 0 1 9 3.8Z"/><path d="M18 4v6h6M12 17h7M12 21h7"/></svg>;
}

function UploadIllustration({ dragging, reduceMotion }) {
  return (
    <motion.div className="upload-illustration" animate={reduceMotion ? undefined : { y: dragging ? -3 : 0 }} transition={transition}>
      <DocumentIcon size={48}/>
    </motion.div>
  );
}

function FormatPicker({ value, onChange, options, operation, onCompress }) {
  return (
    <div className="format-control"><span className="format-label">Convert to</span><div className="format-options" role="group" aria-label="Output format or compression">{options.length ? options.map((format) => <button className={'format-option' + (operation === 'convert' && value === format.id ? ' is-selected' : '')} key={format.id} type="button" aria-pressed={operation === 'convert' && value === format.id} onClick={() => onChange(format.id)}>{format.label}</button>) : <span className="format-empty">No compatible formats for these files.</span>}<button className={'format-option format-option--compress' + (operation === 'compress' ? ' is-selected' : '')} type="button" aria-pressed={operation === 'compress'} onClick={onCompress}>Compress</button></div></div>
  );
}

function FileCard({ item, onRemove, reduceMotion, busy }) {
  const ext = extension(item.file.name).toUpperCase();
  return (
    <motion.li className="file-card" layout={!reduceMotion} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, y: 8 }} transition={transition}>
      <span className="file-card-icon"><DocumentIcon size={25}/></span>
      <span className="file-card-info"><strong title={item.file.name}>{item.file.name}</strong><span>{fileSize(item.file.size)}</span>{item.status === 'Converting' && <span className="progress-track" aria-label="Conversion in progress"><motion.i animate={reduceMotion ? undefined : { x: ['-100%', '210%'] }} transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}/></span>}{item.error && <span className="file-error">{item.error}</span>}</span>
      <span className={'file-status file-status--' + item.status.toLowerCase()}>{item.status === 'Ready' ? 'Ready' : item.status}</span>
      <button className="remove-file" type="button" disabled={busy} aria-label={'Remove ' + item.file.name} onClick={() => onRemove(item.id)}>×</button>
    </motion.li>
  );
}

export default function App() {
  const [items, setItems] = useState([]);
  const [target, setTarget] = useState('png');
  const [operation, setOperation] = useState('convert');
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [compressionLoading, setCompressionLoading] = useState(false);
  const [compressionPlans, setCompressionPlans] = useState([]);
  const [compressionChoices, setCompressionChoices] = useState({});
  const [toast, setToast] = useState('');
  const inputRef = useRef(null);
  const donationButtonRef = useRef(null);
  const reduceMotion = useReducedMotion();
  const readyCount = items.filter((item) => item.status !== 'Converting').length;
  const compatibleFormats = useMemo(() => {
    if (!items.length) return formats;
    const perFileTargets = items.map((item) => availableTargets(item.file));
    return formats.filter((format) => perFileTargets.every((targets) => targets.has(format.id)));
  }, [items]);
  const compressionAvailable = compressionPlans.some((plan) => plan.options.length > 0);
  const actionDisabled = !items.length || busy
    || (operation === 'convert' && (!readyCount || !compatibleFormats.length))
    || (operation === 'compress' && (compressionLoading || !compressionAvailable));
  const actionLabel = busy
    ? (operation === 'compress' ? 'Compressing…' : 'Converting…')
    : compressionLoading && operation === 'compress'
      ? 'Finding sizes…'
      : operation === 'compress' ? 'Compress' : 'Convert';

  useEffect(() => {
    if (compatibleFormats.length && !compatibleFormats.some((format) => format.id === target)) {
      setTarget(compatibleFormats[0].id);
    }
  }, [compatibleFormats, target]);

  useEffect(() => {
    if (operation !== 'compress' || !items.length) {
      setCompressionPlans([]);
      setCompressionChoices({});
      setCompressionLoading(false);
      return undefined;
    }
    let cancelled = false;
    setCompressionLoading(true);
    setCompressionChoices({});
    setCompressionPlans(items.map((item) => ({ item, options: [], loading: true })));
    (async () => {
      for (const item of items) {
        let options = [];
        let error = '';
        try {
          options = await compressionCandidates(item.file);
        } catch (reason) {
          error = reason.message;
        }
        if (cancelled) return;
        setCompressionPlans((current) => current.map((plan) => plan.item.id === item.id ? { ...plan, options, loading: false, error } : plan));
        if (options.length) setCompressionChoices((current) => ({ ...current, [item.id]: 0 }));
      }
    })().finally(() => {
      if (!cancelled) setCompressionLoading(false);
    });
    return () => { cancelled = true; };
  }, [operation, items]);

  useEffect(() => {
    const host = donationButtonRef.current;
    if (!host) return undefined;
    const form = document.createElement('form');
    form.className = 'razorpay-form';
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/payment-button.js';
    script.dataset.payment_button_id = 'pl_U6l1GGqQaLNYso';
    script.async = true;
    form.append(script);
    host.append(form);
    return () => host.replaceChildren();
  }, []);

  function addFiles(fileList) {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    setItems((current) => {
      const known = new Set(current.map((item) => item.file.name + ':' + item.file.size));
      const added = [];
      incoming.forEach((file) => {
        const key = file.name + ':' + file.size;
        if (known.has(key)) return;
        known.add(key);
        added.push({ id: crypto.randomUUID(), file, status: 'Ready' });
      });
      return current.concat(added);
    });
  }

  function removeFile(id) {
    if (!busy) setItems((current) => current.filter((item) => item.id !== id));
  }

  async function convertAll() {
    if (!readyCount || !compatibleFormats.length || busy) return;
    setBusy(true);
    setToast('');
    let converted = 0;
    const pending = items.filter((item) => item.status !== 'Converting');
    for (const item of pending) {
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: 'Converting', error: '' } : entry));
      try {
        const blob = await convertFile(item.file, target);
        saveFile(blob, item.file.name.replace(/\.[^.]*$/, '') + '.' + target);
        setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: 'Converted', error: '' } : entry));
        converted += 1;
      } catch (error) {
        setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: 'Unsupported', error: error.message } : entry));
      }
    }
    setBusy(false);
    setToast(converted ? converted + ' file' + (converted === 1 ? '' : 's') + ' converted' : 'No files were converted');
    window.setTimeout(() => setToast(''), 2600);
  }

  async function compressAll() {
    if (!items.length || busy || compressionLoading) return;
    setBusy(true);
    setToast('');
    let compressedCount = 0;
    let skippedCount = 0;
    let originalBytes = 0;
    let compressedBytes = 0;
    for (const plan of compressionPlans) {
      const item = plan.item;
      const option = plan.options[compressionChoices[item.id] ?? 0];
      if (!option) {
        skippedCount += 1;
        continue;
      }
      const outputName = option.extension === 'gz'
        ? item.file.name + '.gz'
        : item.file.name.replace(/\.[^.]*$/, '') + '.compressed.' + option.extension;
      saveFile(option.blob, outputName);
      compressedCount += 1;
      originalBytes += item.file.size;
      compressedBytes += option.size;
    }
    setBusy(false);
    const savedPercent = originalBytes ? Math.round((1 - compressedBytes / originalBytes) * 100) : 0;
    const message = compressedCount
      ? 'Compressed ' + compressedCount + ' file' + (compressedCount === 1 ? '' : 's') + ' · ' + savedPercent + '% smaller' + (skippedCount ? ' · ' + skippedCount + ' skipped' : '')
      : 'No smaller compression option is available for these files.';
    setToast(message);
    window.setTimeout(() => setToast(''), 3200);
  }

  function cancelQueue() {
    if (!busy) setItems([]);
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    addFiles(event.dataTransfer.files);
  }

  return (
    <motion.main className="page" initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .25 }}>
      <header className="site-header"><span className="footer-brand">convertly</span></header>
      <motion.section className="converter" initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={transition} aria-label="File converter">
        <h1>File Upload</h1>
        <motion.div className={'dropzone' + (dragging ? ' is-dragging' : '')} onDragEnter={(event) => { event.preventDefault(); setDragging(true); }} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); }} onDrop={(event) => { event.stopPropagation(); handleDrop(event); }} onClick={() => inputRef.current?.click()} animate={reduceMotion ? undefined : { borderColor: dragging ? '#a5a5a5' : '#e0e0e0', backgroundColor: dragging ? '#fafafa' : '#ffffff' }} transition={transition}>
          <UploadIllustration dragging={dragging} reduceMotion={reduceMotion}/>
          <p className="drop-instruction">{dragging ? 'Drop your files to add them' : <>Drag and drop or <button type="button" onClick={(event) => { event.stopPropagation(); inputRef.current?.click(); }}>choose file</button> to convert</>}</p>
          <input ref={inputRef} className="file-input" type="file" multiple onChange={(event) => { addFiles(event.target.files); event.target.value = ''; }}/>
        </motion.div>
        <div className="file-guidance"><span>Accepted formats: Images, text, CSV, JSON and XML</span><span>Processed locally</span></div>
        <AnimatePresence initial={false}>{items.length > 0 && <motion.section className="file-queue" initial={reduceMotion ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={reduceMotion ? undefined : { opacity: 0, height: 0 }} transition={transition} aria-label="Selected files"><div className="queue-heading"><h2>Selected files <span>({items.length})</span></h2><button type="button" onClick={() => inputRef.current?.click()} disabled={busy}>+ Add files</button></div><ul>{items.map((item) => <FileCard key={item.id} item={item} onRemove={removeFile} reduceMotion={reduceMotion} busy={busy}/>)}</ul></motion.section>}</AnimatePresence>
        <FormatPicker value={target} onChange={(format) => { setTarget(format); setOperation('convert'); }} options={compatibleFormats} operation={operation} onCompress={() => setOperation('compress')}/>
        <AnimatePresence initial={false}>{operation === 'compress' && <motion.section className="compression-panel" initial={reduceMotion ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={reduceMotion ? undefined : { opacity: 0, height: 0 }} transition={transition} aria-label="Compression size options"><h2>Current size &amp; compression options</h2>{!items.length && <p className="compression-empty">Add files to see available compressed sizes.</p>}{compressionPlans.map((plan) => <div className="compression-file" key={plan.item.id}><div className="compression-file-info"><strong title={plan.item.file.name}>{plan.item.file.name}</strong><span>Current size: {fileSize(plan.item.file.size)}</span></div>{plan.loading ? <span className="compression-empty">Finding possible sizes…</span> : plan.options.length ? <div className="compression-sizes">{plan.options.map((option, index) => <button className={'compression-size' + ((compressionChoices[plan.item.id] ?? 0) === index ? ' is-selected' : '')} key={option.size} type="button" aria-pressed={(compressionChoices[plan.item.id] ?? 0) === index} onClick={() => setCompressionChoices((current) => ({ ...current, [plan.item.id]: index }))}><strong>{fileSize(option.size)}</strong><span>{option.label}</span></button>)}</div> : <span className="compression-empty">{plan.error || 'No smaller size available.'}</span>}</div>)}</motion.section>}</AnimatePresence>
        <div className="actions"><motion.button className="cancel-button" type="button" onClick={cancelQueue} disabled={!items.length || busy} whileHover={reduceMotion ? undefined : { y: -1 }} whileTap={reduceMotion ? undefined : { scale: .98 }} transition={transition}>Cancel</motion.button><motion.button className="convert-button" type="button" onClick={operation === 'compress' ? compressAll : convertAll} disabled={actionDisabled} whileHover={reduceMotion || actionDisabled ? undefined : { y: -1 }} whileTap={reduceMotion || actionDisabled ? undefined : { scale: .98 }} transition={transition}>{actionLabel}</motion.button></div>
      </motion.section>
      <footer className="site-footer">
        <span className="footer-brand">convertly</span>
        <nav aria-label="Contact and support">
          {githubProfile ? <a href={githubProfile} target="_blank" rel="noreferrer">GitHub</a> : <span className="footer-pending" title="GitHub profile URL needed">GitHub</span>}
          <a href={'mailto:' + contactEmail}>Email</a>
          <div ref={donationButtonRef} className="donation-widget" aria-label="Donate with Razorpay" />
        </nav>
      </footer>
      <AnimatePresence>{toast && <motion.div className="toast" role="status" initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, y: 8 }} transition={transition}>{toast}</motion.div>}</AnimatePresence>
    </motion.main>
  );
}
