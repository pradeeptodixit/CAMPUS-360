import { useState, type FormEvent } from 'react';
import { Download, Shield, SlidersHorizontal } from 'lucide-react';
import { Button, Card, Input, Label, PageHeader, Textarea } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

export const SettingsPage = () => {
  const { user, refreshUser } = useAuth();
  const {
    language,
    setLanguage,
    highContrast,
    setHighContrast,
    reducedMotion,
    setReducedMotion,
    fontScale,
    setFontScale,
  } = useAccessibility();
  const { notify } = useToast();

  const [headline, setHeadline] = useState(user?.headline || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [interests, setInterests] = useState((user?.interests || []).join(', '));
  const [privacy, setPrivacy] = useState(
    user?.privacySettings || {
      profilePublic: true,
      showAchievementsPublic: true,
      showSkillsPublic: true,
      showEmailPublic: false,
      allowResourceHistoryRecommendations: true,
      emailNotifications: true,
      realtimeNotifications: true,
    }
  );

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.patch('/auth/me', {
        headline,
        bio,
        interests: interests.split(',').map((s) => s.trim()).filter(Boolean),
        privacySettings: privacy,
        accessibilityPreferences: { language, highContrast, fontScale, reducedMotion },
      });
      await refreshUser();
      notify('Profile, privacy & accessibility preferences saved', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleExport = async () => {
    try {
      const res = await api.get('/privacy/export');
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `campus360-data-export-${user?.institutionalId || 'profile'}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Personal data export downloaded', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleDeactivation = async () => {
    if (!window.confirm('Submit an account deactivation request for administrative review?')) return;
    await api.post('/auth/deactivation-request');
    notify('Deactivation request submitted', 'info');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        badge="System 17 · Privacy Control Centre & Accessibility"
        title="Profile, Privacy & Inclusive Settings"
        subtitle="Manage your public visibility, recommendation consent, bilingual language mode, contrast, motion, and data export."
      />

      <form onSubmit={handleSave} className="space-y-6">
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Identity Profile</h2>
          <div><Label>Headline</Label><Input value={headline} onChange={(e) => setHeadline(e.target.value)} /></div>
          <div><Label>Bio</Label><Textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} /></div>
          <div><Label>Interests (comma-separated — powers Opportunity Engine)</Label><Input value={interests} onChange={(e) => setInterests(e.target.value)} /></div>
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-400" /> Privacy Controls
          </h2>
          {([
            ['profilePublic', 'Allow public Skill Passport profile URL'],
            ['showAchievementsPublic', 'Display verified & public achievements publicly'],
            ['showSkillsPublic', 'Display Skill Passport entries publicly'],
            ['showEmailPublic', 'Expose email address on public profile'],
            ['allowResourceHistoryRecommendations', 'Allow activity-informed resource recommendations'],
            ['realtimeNotifications', 'Receive live Socket.IO notifications'],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between py-1.5 cursor-pointer text-sm text-slate-300">
              <span>{label}</span>
              <input
                type="checkbox"
                checked={privacy[key]}
                onChange={(e) => setPrivacy({ ...privacy, [key]: e.target.checked })}
                className="w-4 h-4 accent-blue-500"
              />
            </label>
          ))}
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-sky-400" /> Accessibility &amp; Language
          </h2>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-slate-300">Interface Language</span>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant={language === 'en' ? 'primary' : 'outline'} onClick={() => setLanguage('en')}>English</Button>
              <Button type="button" size="sm" variant={language === 'hi' ? 'primary' : 'outline'} onClick={() => setLanguage('hi')}>हिन्दी (Hindi)</Button>
            </div>
          </div>
          <label className="flex items-center justify-between text-sm text-slate-300 cursor-pointer">
            <span>High Contrast Theme</span>
            <input type="checkbox" checked={highContrast} onChange={(e) => setHighContrast(e.target.checked)} className="w-4 h-4 accent-blue-500" />
          </label>
          <label className="flex items-center justify-between text-sm text-slate-300 cursor-pointer">
            <span>Reduced Motion</span>
            <input type="checkbox" checked={reducedMotion} onChange={(e) => setReducedMotion(e.target.checked)} className="w-4 h-4 accent-blue-500" />
          </label>
          <div>
            <div className="flex justify-between text-sm text-slate-300 mb-1">
              <span>Text Scale</span>
              <span>{Math.round(fontScale * 100)}%</span>
            </div>
            <input type="range" min={0.9} max={1.25} step={0.05} value={fontScale} onChange={(e) => setFontScale(Number(e.target.value))} className="w-full accent-blue-500" />
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button type="submit">Save All Preferences</Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={handleExport}>
              <Download className="w-4 h-4" /> Export My Data (JSON)
            </Button>
            <Button type="button" variant="ghost" className="text-rose-400 hover:text-rose-300" onClick={handleDeactivation}>
              Request Deactivation
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
};
