import React,{useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {ArrowRight,BookOpen,GraduationCap,ShieldCheck,Eye,EyeOff} from 'lucide-react';
import {supabase} from '../lib/adminApi';
const field='mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white';
function Shell({title,subtitle,children,footer}){return <main className="min-h-[calc(100vh-5rem)] px-4 py-10 md:py-16"><div className="mx-auto grid max-w-5xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950 md:grid-cols-[.9fr_1.1fr]"><aside className="hidden flex-col items-center justify-between bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-950 p-10 text-center text-white md:flex"><div className="flex flex-1 flex-col items-center justify-center"><Link to="/" className="group flex flex-col items-center"><img src="/logo.png" alt="FOSSA Logo" className="h-44 w-44 object-contain drop-shadow-2xl transition-transform duration-300 group-hover:scale-105 lg:h-52 lg:w-52"/><strong className="mt-4 text-3xl font-black tracking-tight">FOSSA</strong></Link><h2 className="mt-6 text-2xl font-black leading-tight">Your academic community, in one place.</h2><p className="mt-3 max-w-xs text-sm leading-6 text-indigo-100/80">Resources, updates and tools for the Faculty of Science.</p></div><p className="flex items-center gap-2 text-xs text-indigo-200/70"><ShieldCheck size={15}/>Secure access for students and approved lecturers.</p></aside><section className="p-6 sm:p-9 md:p-10"><Link to="/" className="mb-7 inline-flex items-center gap-2 font-black text-indigo-700 md:hidden"><img src="/logo.png" alt="" className="h-10 w-10 object-contain"/>FOSSA</Link><p className="text-xs font-extrabold uppercase tracking-[.2em] text-indigo-600">Faculty of Science Students Association</p><h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white">{title}</h1><p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{subtitle}</p><div className="mt-7">{children}</div><div className="mt-7 border-t border-slate-100 pt-5 text-sm text-slate-500 dark:border-slate-800">{footer}</div></section></div></main>}
export function LoginPage(){const navigate=useNavigate();const[email,setEmail]=useState(''),[password,setPassword]=useState(''),[show,setShow]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');const submit=async e=>{e.preventDefault();setError('');if(!supabase){setError('Authentication is not configured. Contact the site owner.');return}setBusy(true);try{const{data,error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;const response=await fetch('/api/auth/profile',{headers:{Authorization:'Bearer '+data.session.access_token}});const profile=await response.json().catch(()=>({}));if(!response.ok)throw Error(profile.error||'Could not verify account role.');navigate(profile.role==='super_admin'?'/admin':profile.role==='lecturer'?'/lecturer':'/dashboard',{replace:true})}catch(e){await supabase?.auth.signOut();setError(e.message||'Sign in failed.')}finally{setBusy(false)}};return <Shell title="Sign in to FOSSA" subtitle="Use your registered email and password to continue." footer={<>New to FOSSA? <Link to="/signup" className="font-bold text-indigo-700 dark:text-indigo-300">Create an account</Link></>}><form onSubmit={submit} className="space-y-5"><label className="block text-sm font-bold">Email address<input className={field} type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label className="block text-sm font-bold"><span className="flex items-center justify-between"><span>Password</span><Link to="/forgot-password" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">Forgot password?</Link></span><span className="relative mt-1.5 block"><input className={field+' mt-0 pr-12'} type={show?'text':'password'} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password"/><button type="button" onClick={()=>setShow(!show)} aria-label={show?'Hide password':'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></span></label>{error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}<button disabled={busy||!supabase} className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-3.5 font-bold text-white disabled:opacity-60">{busy?'Signing in…':'Sign in'}<ArrowRight size={17}/></button><p className="text-center text-xs leading-5 text-slate-400">Super administrators sign in here too. Admin access is assigned securely by an authorized administrator.</p></form></Shell>}
export function ForgotPasswordPage(){
  const [step,setStep]=useState('email');
  const [email,setEmail]=useState('');
  const [otp,setOtp]=useState('');
  const [password,setPassword]=useState('');
  const [confirm,setConfirm]=useState('');
  const [show,setShow]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');

  const sendOtp=async e=>{
    e?.preventDefault();
    setError('');setNotice('');
    if(!email.trim()){setError('Enter your registered email address.');return;}
    if(!supabase){
      setStep('otp');
      setNotice('Demo mode: Supabase Auth is not configured yet. Enter any 8-digit code to preview the reset flow.');
      return;
    }
    setBusy(true);
    try{
      const {error}=await supabase.auth.resetPasswordForEmail(email.trim());
      if(error)throw error;
      setStep('otp');
      setNotice('A verification code (OTP) has been sent to '+email.trim()+'. Check your inbox and spam folder.');
    }catch(err){
      setError(err.message||'Could not send verification code.');
    }finally{
      setBusy(false);
    }
  };

  const verifyOtp=async e=>{
    e.preventDefault();
    setError('');setNotice('');
    const code=otp.replace(/\D/g,'');
    if(code.length<8){setError('Enter the 8-digit verification code.');return;}
    if(!supabase){
      setStep('reset');
      setNotice('Demo mode: Code accepted. You can preview setting a new password below.');
      return;
    }
    setBusy(true);
    try{
      const {error}=await supabase.auth.verifyOtp({email:email.trim(),token:code,type:'recovery'});
      if(error)throw error;
      setStep('reset');
      setNotice('Code verified! Enter your new password below.');
    }catch(err){
      setError(err.message||'Invalid or expired verification code.');
    }finally{
      setBusy(false);
    }
  };

  const updatePassword=async e=>{
    e.preventDefault();
    setError('');setNotice('');
    if(password.length<8){setError('Password must contain at least 8 characters.');return;}
    if(password!==confirm){setError('Passwords do not match.');return;}
    if(!supabase){
      setStep('done');
      return;
    }
    setBusy(true);
    try{
      const {error}=await supabase.auth.updateUser({password});
      if(error)throw error;
      setStep('done');
    }catch(err){
      setError(err.message||'Could not update password.');
    }finally{
      setBusy(false);
    }
  };

  const stepMeta={
    email:{title:'Reset your password',subtitle:'Enter your registered email address and we will send you a one-time verification code (OTP).'},
    otp:{title:'Verify your code',subtitle:'Enter the 8-digit OTP sent to '+(email||'your email address')+'.'},
    reset:{title:'Set a new password',subtitle:'Choose a strong new password for your FOSSA account.'},
    done:{title:'Password updated',subtitle:'Your password has been changed successfully.'},
  }[step];

  return (
    <Shell
      title={stepMeta.title}
      subtitle={stepMeta.subtitle}
      footer={<>Remembered your password? <Link to="/login" className="font-bold text-indigo-700 dark:text-indigo-300">Back to sign in</Link></>}
    >
      <div className="mb-6 flex items-center gap-2 text-xs font-bold">
        {['Email','Verify OTP','New password'].map((label,i)=>{
          const activeIndex=['email','otp','reset','done'].indexOf(step);
          const done=i<activeIndex||step==='done';
          const active=i===activeIndex;
          return (
            <React.Fragment key={label}>
              <span className={'rounded-full px-2.5 py-1 '+(done?'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300':active?'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300':'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500')}>
                {i+1}. {label}
              </span>
              {i<2&&<span className="h-px flex-1 bg-slate-200 dark:bg-slate-800"/>}
            </React.Fragment>
          );
        })}
      </div>

      {notice&&<p role="status" className="mb-4 rounded-xl bg-indigo-50 p-3 text-sm text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200">{notice}</p>}
      {error&&<p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}

      {step==='email'&&(
        <form onSubmit={sendOtp} className="space-y-5">
          <label className="block text-sm font-bold">Email address<input className={field} type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
          <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-3.5 font-bold text-white hover:bg-indigo-800 disabled:opacity-60">
            {busy?'Sending code…':'Send verification code'}<ArrowRight size={17}/>
          </button>
        </form>
      )}

      {step==='otp'&&(
        <form onSubmit={verifyOtp} className="space-y-5">
          <label className="block text-sm font-bold">8-digit verification code (OTP)
            <input
              className={field+' text-center text-2xl font-black tracking-[0.4em] tabular-nums'}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              required
              value={otp}
              onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,8))}
              placeholder="00000000"
            />
          </label>
          <button disabled={busy||otp.length<8} className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-3.5 font-bold text-white hover:bg-indigo-800 disabled:opacity-60">
            {busy?'Verifying…':'Verify code'}<ArrowRight size={17}/>
          </button>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <button type="button" onClick={()=>{setStep('email');setOtp('');setError('');setNotice('');}} className="hover:text-indigo-600 dark:hover:text-indigo-400">Change email</button>
            <button type="button" disabled={busy} onClick={sendOtp} className="text-indigo-600 hover:underline dark:text-indigo-400 disabled:opacity-60">Resend code</button>
          </div>
        </form>
      )}

      {step==='reset'&&(
        <form onSubmit={updatePassword} className="space-y-5">
          <label className="block text-sm font-bold">New password
            <span className="relative mt-1.5 block">
              <input className={field+' mt-0 pr-12'} type={show?'text':'password'} autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/>
              <button type="button" onClick={()=>setShow(!show)} aria-label={show?'Hide password':'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{show?<EyeOff size={18}/>:<Eye size={18}/>}</button>
            </span>
          </label>
          <label className="block text-sm font-bold">Confirm new password
            <input className={field} type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Enter new password again"/>
          </label>
          <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-3.5 font-bold text-white hover:bg-indigo-800 disabled:opacity-60">
            {busy?'Saving…':'Save new password'}<ArrowRight size={17}/>
          </button>
        </form>
      )}

      {step==='done'&&(
        <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
          <ShieldCheck size={26}/>
          <h2 className="mt-3 text-lg font-black">All set!</h2>
          <p className="mt-1 text-sm leading-6">
            {supabase?'Your password has been updated. You can now sign in with your new password.':'Demo preview complete! Once Supabase Auth is connected in .env, this flow will email a real OTP and update the user password.'}
          </p>
          <Link to="/login" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-4 py-3 text-sm font-bold text-white hover:bg-indigo-800">
            Go to sign in <ArrowRight size={16}/>
          </Link>
        </div>
      )}
    </Shell>
  );
}
const FOSSA_DEPARTMENTS = [
  'Computer Science',
  'Computer Information System (CIS)',
  'Microbiology',
  'Biochemistry',
  'Biology',
  'Chemistry',
  'Physics',
  'Mathematics',
  'Health Information Management',
];

const FOSSA_LEVELS = [100, 200, 300, 400, 500, 600];

export function SignupPage() {
  const [name, setName] = useState('');
  const [role, setRole] = useState('student');
  const [uniqueId, setUniqueId] = useState('');
  const [department, setDepartment] = useState('Computer Science');
  const [level, setLevel] = useState('100');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const isLecturer = role === 'lecturer';

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please upload a JPG, PNG, or WebP image for your profile picture.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setError('Profile picture must be 3 MB or smaller.');
      return;
    }
    setError('');
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!supabase) {
      setError('Authentication is not configured. Contact the site owner.');
      return;
    }
    if (!photoFile) {
      setError('Please upload a clear photo of your actual face.');
      return;
    }
    if (password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    const cleanedId = uniqueId.trim().toUpperCase().replace(/\s+/g, '');
    if (cleanedId.length < 4) {
      setError(
        isLecturer
          ? 'Please enter a valid Staff ID.'
          : 'Please enter a valid university matric number.'
      );
      return;
    }

    setBusy(true);
    try {
      const metadata = {
        display_name: name.trim(),
        matric_number: cleanedId,
        requested_role: role,
        ...(isLecturer ? {} : { level: Number(level) }),
      };

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: metadata },
      });
      if (signUpError) throw signUpError;

      // Upload profile picture if session is active (email confirmation disabled)
      if (data.session && data.user && photoFile) {
        try {
          const ext = photoFile.type === 'image/jpeg' ? 'jpg' : photoFile.type.split('/')[1] || 'png';
          const path = `${data.user.id}/avatar-${Date.now()}.${ext}`;
          const { error: uploadErr } = await supabase.storage
            .from('fossa-academic-files')
            .upload(path, photoFile, { contentType: photoFile.type, upsert: true });
          if (!uploadErr) {
            const { data: pub } = supabase.storage.from('fossa-academic-files').getPublicUrl(path);
            await supabase.auth.updateUser({ data: { avatar_url: pub.publicUrl } });
          }
        } catch {
          // Non-fatal: continue onboarding if storage policy blocks direct client upload
        }
      }

      if (data.session) {
        const response = await fetch('/api/auth/profile', {
          headers: { Authorization: 'Bearer ' + data.session.access_token },
        });
        const profile = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw Error(profile.error || 'Account created, but role verification failed.');
        }
        window.location.assign(
          profile.role === 'super_admin'
            ? '/admin'
            : profile.role === 'lecturer'
              ? '/lecturer'
              : '/dashboard'
        );
        return;
      }
      setSuccess(true);
    } catch (err) {
      setError(
        err?.code === '23505'
          ? isLecturer
            ? 'That Staff ID is already registered.'
            : 'That matric number is already registered.'
          : err.message || 'Could not create account.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell
      title="Create your account"
      subtitle="Register to access FOSSA academic resources and updates."
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" className="font-bold text-indigo-700 dark:text-indigo-300">
            Sign in
          </Link>
        </>
      }
    >
      {success ? (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
        >
          <ShieldCheck size={24} />
          <h2 className="mt-3 text-lg font-black">Account created</h2>
          <p className="mt-2 text-sm leading-6">
            Your FOSSA account has been created.{' '}
            {isLecturer
              ? 'Your lecturer application has been submitted with status Pending. You will have standard student access until an authorized administrator approves your application.'
              : 'You can sign in now.'}
          </p>
          <Link
            to="/login"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-4 py-3 text-sm font-bold text-white"
          >
            Go to sign in <ArrowRight size={16} />
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {/* Role selector first so ID/level fields adapt immediately */}
          <fieldset>
            <legend className="mb-2 text-sm font-bold">I am joining as</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  value: 'student',
                  label: 'Student',
                  note: 'Academic resources and student tools',
                  icon: GraduationCap,
                },
                {
                  value: 'lecturer',
                  label: 'Lecturer',
                  note: 'Request teaching and lecturer access',
                  icon: BookOpen,
                },
              ].map(({ value, label, note, icon: Icon }) => (
                <button
                  type="button"
                  key={value}
                  onClick={() => {
                    setRole(value);
                    setUniqueId('');
                  }}
                  className={
                    'rounded-xl border p-3 text-left transition ' +
                    (role === value
                      ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-500/15 dark:bg-indigo-950/40'
                      : 'border-slate-200 dark:border-slate-700')
                  }
                >
                  <span className="flex items-center gap-2 font-bold">
                    <Icon size={18} className="text-indigo-600" />
                    {label}
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-slate-500">{note}</span>
                </button>
              ))}
            </div>
            {isLecturer && (
              <p className="mt-2 text-xs leading-5 text-amber-700 dark:text-amber-300">
                Lecturer accounts require administrator approval. Your application will be marked pending and you will not have lecturer permissions until approved.
              </p>
            )}
          </fieldset>

          {/* Profile Picture */}
          <div>
            <span className="block text-sm font-bold">Profile picture *</span>
            <div className="mt-1.5 flex items-center gap-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/60">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-indigo-200 bg-indigo-100 text-xs font-bold text-indigo-600 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                {photoPreview ? (
                  <img src={photoPreview} alt="Profile preview" className="h-full w-full object-cover" />
                ) : (
                  'Photo'
                )}
              </div>
              <div className="min-w-0 flex-1">
                <label className="inline-flex cursor-pointer items-center rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700">
                  {photoFile ? 'Change photo' : 'Upload face photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </label>
                <p className="mt-1.5 text-[11px] font-semibold leading-snug text-amber-700 dark:text-amber-300">
                  Upload a clear photo of your actual face — do not use random pictures, avatars, or logos.
                </p>
              </div>
            </div>
          </div>

          <label className="block text-sm font-bold">
            Full name
            <input
              className={field}
              autoComplete="name"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name"
            />
          </label>

          {/* Unique ID: Matric number (Student) or Staff ID (Lecturer) */}
          <label className="block text-sm font-bold">
            {isLecturer ? 'Staff ID' : 'Matric number'}
            <input
              className={field + ' uppercase'}
              autoComplete="off"
              required
              maxLength={32}
              minLength={4}
              value={uniqueId}
              onChange={(e) => setUniqueId(e.target.value.toUpperCase())}
              placeholder={isLecturer ? 'e.g. AU/STF/SCI/0142' : 'e.g. AU/CSC/23/0123'}
            />
            <span className="mt-1 block text-xs font-normal text-slate-500">
              {isLecturer
                ? 'Enter your official university Staff ID. Each Staff ID can only be registered once.'
                : 'Enter your official university matriculation number. Each matric number can only be registered once.'}
            </span>
          </label>

          {/* Department & Level */}
          <div className={isLecturer ? 'grid gap-4' : 'grid gap-4 sm:grid-cols-2'}>
            <label className="block text-sm font-bold">
              Department
              <select
                className={field}
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              >
                {FOSSA_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </label>

            {!isLecturer && (
              <label className="block text-sm font-bold">
                Current level
                <select
                  className={field}
                  required
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                >
                  {FOSSA_LEVELS.map((lv) => (
                    <option key={lv} value={lv}>
                      {lv} Level
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-[11px] font-normal text-slate-500">
                  Your level will update when the semester/session ends.
                </span>
              </label>
            )}
          </div>

          <label className="block text-sm font-bold">
            Email address
            <input
              className={field}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </label>

          <label className="block text-sm font-bold">
            Password
            <span className="relative mt-1.5 block">
              <input
                className={field + ' mt-0 pr-12'}
                type={show ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
              <button
                type="button"
                onClick={() => setShow(!show)}
                aria-label={show ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>

          <label className="block text-sm font-bold">
            Confirm password
            <input
              className={field}
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Enter password again"
            />
          </label>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300"
            >
              {error}
            </p>
          )}

          <button
            disabled={busy || !supabase}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-3.5 font-bold text-white hover:bg-indigo-800 disabled:opacity-60"
          >
            {busy ? 'Creating account…' : 'Create account'}
            <ArrowRight size={17} />
          </button>

          <p className="text-center text-xs leading-5 text-slate-400">
            Super admin accounts can only be created and assigned by the site owner, never through public sign-up.
          </p>
        </form>
      )}
    </Shell>
  );
}
