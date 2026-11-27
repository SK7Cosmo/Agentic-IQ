'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Award,
  Clock,
  Bot,
  Lightbulb,
  BookOpen
} from 'lucide-react';
import { useVoiceOutput } from '@/hooks/useVoiceOutput';
import { VoiceSpeakerButton } from '@/components/VoiceSpeakerButton';

import type { LessonContent } from './lesson-fixtures';

export default function Lesson({ moduleId, lesson }: { moduleId: string; lesson: LessonContent }) {
  const { speak, stop: stopSpeaking, isSpeaking } = useVoiceOutput();

  return (
    <div className="max-w-4xl mx-auto space-y-10 pb-16">
      {/* Top Breadcrumb & Audio Narration Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-color pb-5">
        <Link
          href={`/curriculum/${moduleId}`}
          className="inline-flex items-center gap-2 text-text-muted hover:text-deep-ink font-bold text-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Learning Atlas Module</span>
        </Link>

        <div className="flex items-center gap-3">
          <span className="text-[11px] text-text-muted flex items-center gap-1 font-medium">
            <Clock className="w-3.5 h-3.5" /> {lesson.readingTimeMins} min read
          </span>
          <VoiceSpeakerButton
            isSpeaking={isSpeaking}
            onToggle={() => {
              if (isSpeaking) {
                stopSpeaking();
              } else {
                speak(`${lesson.title}. ${lesson.body.join(' ')}`);
              }
            }}
            size="md"
          />
        </div>
      </div>

      {/* Editorial Lesson Header */}
      <div className="space-y-3">
        <span className="studio-pill bg-electric-indigo/10 text-electric-indigo border border-electric-indigo/20 text-[10px] font-bold">
          {lesson.stage}
        </span>
        <h1 className="text-3xl md:text-5xl font-black text-deep-ink tracking-tight font-editorial">
          {lesson.title}
        </h1>
      </div>

      {/* Intuitive Analogy Callout Box */}
      {lesson.analogy && (
        <div className="p-6 rounded-2xl bg-amber-500/5 border border-amber-500/20 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
            <Lightbulb className="w-4 h-4 text-amber-600" />
            <span>Intuitive Mental Model</span>
          </div>
          <p className="text-xs md:text-sm text-charcoal leading-relaxed italic">
            &ldquo;{lesson.analogy}&rdquo;
          </p>
        </div>
      )}

      {/* Lesson Body Paragraphs */}
      <div className="studio-card rounded-3xl p-8 md:p-10 bg-white space-y-6">
        {lesson.body.map((para, i) => (
          <p key={i} className="text-sm md:text-base text-charcoal leading-relaxed">
            {para}
          </p>
        ))}
      </div>

      {/* Key Takeaways Section */}
      {lesson.keyPoints.length > 0 && <div className="p-8 rounded-3xl bg-soft-neutral/70 border border-border-color space-y-4">
        <h3 className="font-bold text-deep-ink text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>Core Takeaways</span>
        </h3>
        <ul className="space-y-2.5">
          {lesson.keyPoints.map((pt, i) => (
            <li key={i} className="flex items-start gap-2.5 text-xs md:text-sm text-charcoal">
              <span className="text-electric-indigo font-bold shrink-0">•</span>
              <span className="leading-relaxed">{pt}</span>
            </li>
          ))}
        </ul>
      </div>}

      {/* Contextual Action Cards: AI Tutor + Reasoning Studio */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
        {/* Contextual Socratic Tutor Card */}
        <div className="studio-card rounded-2xl p-6 bg-white flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-electric-indigo">
              <Bot className="w-4 h-4" />
              <span>Socratic Studio Companion</span>
            </div>
            <h4 className="text-base font-bold text-deep-ink">Have questions on this concept?</h4>
            <p className="text-xs text-text-muted leading-relaxed">
              Ask your AI tutor to clarify mathematical projections or generate code examples.
            </p>
          </div>
          <Link
            href="/tutor"
            className="w-full py-3 rounded-xl bg-soft-neutral hover:bg-neutral-200 text-deep-ink text-xs font-bold transition-all border border-border-color flex items-center justify-center gap-2"
          >
            <span>Consult Studio Tutor</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Reasoning Studio Verification Card */}
        <div className="studio-card-elevated rounded-2xl p-6 bg-white flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
              <Award className="w-4 h-4 text-amber-600" />
              <span>Verify Your Understanding</span>
            </div>
            <h4 className="text-base font-bold text-deep-ink">Test Your Reasoning</h4>
            <p className="text-xs text-text-muted leading-relaxed">
              Explain this concept verbally in the Reasoning Studio to calibrate your mastery score.
            </p>
          </div>
          <Link
            href="/assessment/diagnostic"
            className="w-full py-3 rounded-xl bg-electric-indigo hover:bg-electric-indigo-dark text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2"
          >
            <span>Launch Reasoning Studio</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
