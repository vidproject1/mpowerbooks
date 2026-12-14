import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle2,
  FileText,
  Landmark,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const WelcomeTourModal: React.FC = () => {
  const { showTour, dismissTour, setActiveTab, setMode, lang } = useApp();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (showTour) setStep(0);
  }, [showTour]);

  if (!showTour) return null;

  const isFr = lang === 'fr';

  const steps = [
    {
      badge: isFr ? 'Étape 1 sur 4 · Profil & Cabinet' : 'Step 1 of 4 · Practice & Business Setup',
      title: isFr
        ? 'Bienvenue sur MPowerBooks — La comptabilité simplifiée'
        : 'Welcome to MPowerBooks — Accounting Made Simple',
      body: isFr
        ? 'Gérez plusieurs entités (Afrique du Sud IFRS & RDC SYSCOHADA) en Mode Cabinet, ou basculez en Mode Client SaaS pour offrir aux PME une vue claire sans jargon comptable.'
        : 'Run your accounting firm in Practice Mode across South African (IFRS SME) and DRC (SYSCOHADA) clients — or switch to Client SaaS Mode to preview the plain-English SME experience.',
      icon: <Building2 className="w-6 h-6 text-[#0F2942]" />,
      ctaLabel: isFr ? 'Ouvrir Gestion Cabinet' : 'Create / Manage Business Profiles',
      ctaAction: () => {
        setMode('PRACTICE');
        setActiveTab('practice');
        dismissTour();
      },
    },
    {
      badge: isFr ? 'Étape 2 sur 4 · Flux Bancaires' : 'Step 2 of 4 · Smart Bank Reconciliation',
      title: isFr
        ? 'Rapprochez vos relevés bancaires en quelques secondes'
        : 'Reconcile Bank Feeds & Auto-Match Invoices',
      body: isFr
        ? 'Importez vos relevés CSV (FNB, Nedbank, Absa, Rawbank), approuvez les suggestions automatiques en un clic, fractionnez les reçus et interrogez vos clients directement.'
        : 'Import FNB, Nedbank, Absa, or Rawbank CSV statements, batch-approve suggested matches in 1 click, split receipts across VAT rates, or flag unknown spends for clients.',
      icon: <Landmark className="w-6 h-6 text-[#0F2942]" />,
      ctaLabel: isFr ? 'Ouvrir Rapprochement Bancaire' : 'Go to Bank Reconciliation',
      ctaAction: () => {
        setMode('PRACTICE');
        setActiveTab('bank');
        dismissTour();
      },
    },
    {
      badge: isFr ? 'Étape 3 sur 4 · Facturation & Relevés' : 'Step 3 of 4 · Invoicing & Statements',
      title: isFr
        ? 'Émettez des factures conformes et des relevés PDF'
        : 'Create Tax Invoices, Quotes & Statements',
      body: isFr
        ? 'Créez des devis et factures conformes SARS/DGI, vérifiez automatiquement les seuils, envoyez des rappels WhatsApp et générez des relevés clients/fournisseurs.'
        : 'Issue SARS-compliant Tax Invoices & Quotes, generate Customer and Supplier Statements with running balances, and send 1-click WhatsApp payment reminders.',
      icon: <FileText className="w-6 h-6 text-[#0F2942]" />,
      ctaLabel: isFr ? 'Créer une Facture' : 'Create First Invoice',
      ctaAction: () => {
        setActiveTab('invoices');
        dismissTour();
      },
    },
    {
      badge: isFr ? 'Étape 4 sur 4 · Fiscalité & Rapports' : 'Step 4 of 4 · Live Tax & Financial Control',
      title: isFr
        ? 'Suivez vos échéances SARS VAT201 & DGI TVA en direct'
        : 'Stay Ahead of SARS VAT201, EMP201 & DGI TVA',
      body: isFr
        ? 'Chaque écriture met à jour automatiquement votre TVA201/TVA, votre Bilan et votre Balance Générale. Exportez en PDF ou CSV à tout moment.'
        : 'Every invoice, expense, and bank transaction updates your VAT201 boxes, P&L, Balance Sheet, and Trial Balance in real time with plain-English tax explanations.',
      icon: <Calculator className="w-6 h-6 text-[#0F2942]" />,
      ctaLabel: isFr ? 'Explorer Centre Fiscal' : 'Open Tax Center',
      ctaAction: () => {
        setActiveTab('tax');
        dismissTour();
      },
    },
  ];

  const current = steps[step];
  const pct = ((step + 1) / steps.length) * 100;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
        {/* Navy Header Band */}
        <div className="bg-[#0F2942] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-200">
            <Sparkles className="w-4 h-4 text-blue-300" />
            <span>{current.badge}</span>
          </div>
          <button
            onClick={dismissTour}
            className="text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1"
          >
            {isFr ? 'Passer' : 'Skip Tour'} <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 bg-slate-100">
          <div
            className="h-full bg-[#1D4ED8] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
              {current.icon}
            </div>
            <div>
              <h3 className="text-lg font-display font-bold text-slate-900 leading-snug">
                {current.title}
              </h3>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{current.body}</p>
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={current.ctaAction}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0F2942] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {current.ctaLabel}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {steps.map((_, i) => (
              <button
                key={i}
                onClick={() => setStep(i)}
                className={`h-2 rounded-full transition-all ${
                  i === step ? 'w-6 bg-[#0F2942]' : 'w-2 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                onClick={() => setStep((s) => s - 1)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200"
              >
                {isFr ? 'Précédent' : 'Back'}
              </button>
            )}
            {step < steps.length - 1 ? (
              <button
                onClick={() => setStep((s) => s + 1)}
                className="px-4 py-2 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {isFr ? 'Suivant' : 'Next'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={dismissTour}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isFr ? 'Commencer' : 'Get Started'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
