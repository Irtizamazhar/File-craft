'use client';
import {useCallback,useEffect,useMemo,useState} from 'react';
import {Copy,RefreshCw} from 'lucide-react';
import {generatePassword,passwordStrength,planPassword,MAX_EXCLUDE,MAX_LENGTH,MIN_LENGTH,SYMBOLS,type PasswordOptions} from '@/lib/everyday-tools/password';
import {useCopy} from './client-utils';
import styles from './tools.module.css';

const secureRandom=(count:number)=>crypto.getRandomValues(new Uint32Array(count));

export default function PasswordGenerator(){
  const [lengthText,setLengthText]=useState('16');
  const [options,setOptions]=useState<Omit<PasswordOptions,'length'>>({upper:true,lower:true,digits:true,symbols:true,avoidAmbiguous:false,exclude:'',requireEach:true});
  const [password,setPassword]=useState('');
  const [supported,setSupported]=useState<boolean|null>(null);
  const {label,copy}=useCopy('Copy password');

  const length=/^\d{1,3}$/.test(lengthText.trim())?Number(lengthText):NaN;
  const settings=useMemo(()=>({...options,length}),[options,length]);
  const plan=useMemo(()=>planPassword(settings),[settings]);

  const generate=useCallback(()=>{
    if(!plan.ok||!supported)return;
    setPassword(generatePassword(settings,secureRandom));
  },[plan,settings,supported]);

  useEffect(()=>{setSupported(typeof crypto!=='undefined'&&typeof crypto.getRandomValues==='function')},[]);
  // A new password whenever the settings change, as long as they are valid.
  useEffect(()=>{if(plan.ok&&supported)setPassword(generatePassword(settings,secureRandom));else setPassword('')},[plan,settings,supported]);

  const strength=plan.ok?passwordStrength(settings.length,plan.pool.length):null;
  const set=<K extends keyof typeof options>(key:K,value:(typeof options)[K])=>setOptions(current=>({...current,[key]:value}));
  const sliderValue=Number.isFinite(length)?Math.min(MAX_LENGTH,Math.max(MIN_LENGTH,length)):16;

  return <div className={styles.split}>
    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>Your password</h2>
      <p className={styles.password} data-testid="password" translate="no">{password||'\u00a0'}</p>
      {supported===false&&<p className={styles.error} role="alert">Your browser does not offer secure random numbers (the Web Crypto API), so no password was generated. Update your browser or use a different one.</p>}
      {!plan.ok&&supported!==false&&<p className={styles.error} role="alert">{plan.error}</p>}
      {strength&&password&&<div className={styles.stack} style={{gap:6}}>
        <div className={styles.row} style={{justifyContent:'space-between'}}><span className={styles.label}>Strength: {strength.label}</span><span className={styles.small}>about {Math.floor(strength.bits)} bits of entropy</span></div>
        <div className={styles.meter} aria-hidden="true"><span className={styles['tone'+strength.score]} style={{width:Math.max(8,Math.min(100,strength.bits/128*100))+'%'}}/></div>
      </div>}
      <div className={styles.row}>
        <button type="button" className={'btn btn-primary '+styles.button} onClick={generate} disabled={!plan.ok||!supported}><RefreshCw size={17} aria-hidden="true"/>Generate new password</button>
        <button type="button" className={'btn btn-outline '+styles.button} onClick={()=>void copy(password)} disabled={!password}><Copy size={17} aria-hidden="true"/>{label}</button>
      </div>
    </div>

    <div className={styles.panel+' '+styles.stack}>
      <h2 className={styles.heading}>Settings</h2>
      <div className={styles.field}>
        <span className={styles.label} id="pw-length">Length (characters)</span>
        <div className={styles.inline}>
          <input className={styles.range} type="range" min={MIN_LENGTH} max={MAX_LENGTH} value={sliderValue} aria-labelledby="pw-length" onChange={event=>setLengthText(event.target.value)}/>
          <input className={styles.input+' '+styles.lengthInput} type="number" inputMode="numeric" min={MIN_LENGTH} max={MAX_LENGTH} value={lengthText} aria-label="Password length in characters" aria-invalid={!Number.isFinite(length)||length<MIN_LENGTH||length>MAX_LENGTH} onChange={event=>setLengthText(event.target.value)}/>
        </div>
      </div>
      <fieldset className={styles.stack} style={{border:0,padding:0,margin:0,gap:2}}>
        <legend className={styles.label}>Include</legend>
        <label className={styles.check}><input type="checkbox" checked={options.upper} onChange={event=>set('upper',event.target.checked)}/>Uppercase letters (A–Z)</label>
        <label className={styles.check}><input type="checkbox" checked={options.lower} onChange={event=>set('lower',event.target.checked)}/>Lowercase letters (a–z)</label>
        <label className={styles.check}><input type="checkbox" checked={options.digits} onChange={event=>set('digits',event.target.checked)}/>Numbers (0–9)</label>
        <label className={styles.check}><input type="checkbox" checked={options.symbols} onChange={event=>set('symbols',event.target.checked)}/>Symbols ({SYMBOLS})</label>
      </fieldset>
      <fieldset className={styles.stack} style={{border:0,padding:0,margin:0,gap:2}}>
        <legend className={styles.label}>Rules</legend>
        <label className={styles.check}><input type="checkbox" checked={options.requireEach} onChange={event=>set('requireEach',event.target.checked)}/>Use at least one of each selected type</label>
        <label className={styles.check}><input type="checkbox" checked={options.avoidAmbiguous} onChange={event=>set('avoidAmbiguous',event.target.checked)}/>Avoid look-alike characters (I, l, 1, O, 0, o)</label>
      </fieldset>
      <label className={styles.field}>
        <span>Exclude these characters</span>
        <input className={styles.input} value={options.exclude} maxLength={MAX_EXCLUDE} spellCheck={false} autoComplete="off" placeholder="For example: {}[]<>" onChange={event=>set('exclude',event.target.value)}/>
      </label>
    </div>
  </div>;
}
