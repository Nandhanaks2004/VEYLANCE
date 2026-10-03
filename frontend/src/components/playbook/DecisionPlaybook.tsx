import { useState } from 'react';
import { Shield, CheckCircle2, XCircle, ChevronRight } from 'lucide-react';

interface PlaybookStep {
  id: number;
  question: string;
  options: {
    id: string;
    text: string;
    isCorrect: boolean;
    explanation: string;
    evidenceToReveal?: string;
  }[];
}

interface PlaybookDef {
  rule_id: string;
  steps: PlaybookStep[];
}

const PLAYBOOKS: Record<string, PlaybookDef> = {
  "RULE-001": {
    rule_id: "RULE-001",
    steps: [
      {
        id: 1,
        question: "What should you inspect first when investigating Brute Force alerts?",
        options: [
          { id: 'A', text: 'Review the source IP and affected account', isCorrect: true, explanation: 'Correct. You must identify where the attack originates and who is targeted.', evidenceToReveal: 'Source IP is external and targeting the "administrator" account.' },
          { id: 'B', text: 'Immediately close the alert', isCorrect: false, explanation: 'Incorrect. You must verify if the brute force succeeded before closing.' },
          { id: 'C', text: 'Check the host wallpaper', isCorrect: false, explanation: 'Incorrect. This is irrelevant to authentication anomalies.' },
        ]
      },
      {
        id: 2,
        question: "Five failed authentications are observed from the same source IP. What should you investigate next?",
        options: [
          { id: 'A', text: 'Disable the rule to reduce noise', isCorrect: false, explanation: 'Incorrect. This leaves the network blind.' },
          { id: 'B', text: 'Search for subsequent successful logins from that IP', isCorrect: true, explanation: 'Correct. A successful login following failures indicates a potential compromise.', evidenceToReveal: 'A successful login from the same IP occurred 2 minutes after the failures.' },
          { id: 'C', text: 'Delete the failed events', isCorrect: false, explanation: 'Incorrect. Never delete forensic evidence.' },
        ]
      },
      {
        id: 3,
        question: "A successful login occurs immediately after the failures. What should you do?",
        options: [
          { id: 'A', text: 'Ignore the successful login as it might be legitimate', isCorrect: false, explanation: 'Incorrect. The preceding failures strongly suggest the login was unauthorized.' },
          { id: 'B', text: 'Correlate the successful login with the preceding failures and escalate', isCorrect: true, explanation: 'Correct. This is a confirmed account compromise and requires immediate containment.', evidenceToReveal: 'Escalation recommended. Account compromise confirmed.' },
        ]
      }
    ]
  },
  "DEFAULT": {
    rule_id: "DEFAULT",
    steps: [
      {
        id: 1,
        question: "What is the primary action to take for this alert?",
        options: [
          { id: 'A', text: 'Review the raw event telemetry and related events', isCorrect: true, explanation: 'Correct. The first step is always to understand the scope and context of the alert.', evidenceToReveal: 'Telemetry shows the raw execution arguments and network connections.' },
          { id: 'B', text: 'Assume it is a false positive', isCorrect: false, explanation: 'Incorrect. Always verify with evidence.' },
        ]
      },
      {
        id: 2,
        question: "Based on the related events, what is your next step?",
        options: [
          { id: 'A', text: 'Identify if the behavior is normal for this host/user', isCorrect: true, explanation: 'Correct. Baselining against normal behavior helps separate anomalies from business operations.', evidenceToReveal: 'Activity is highly anomalous for this environment.' },
          { id: 'B', text: 'Close the alert', isCorrect: false, explanation: 'Incorrect. Investigation is incomplete.' },
        ]
      }
    ]
  }
};

interface DecisionPlaybookProps {
  ruleId: string;
  onComplete: (summary: string) => void;
}

export function DecisionPlaybook({ ruleId, onComplete }: DecisionPlaybookProps) {
  const playbook = PLAYBOOKS[ruleId] || PLAYBOOKS["DEFAULT"];
  
  const [currentStep, setCurrentStep] = useState(0);
  const [selections, setSelections] = useState<Record<number, string>>({});
  const [feedback, setFeedback] = useState<Record<number, { correct: boolean; msg: string; evidence?: string }>>({});
  
  const step = playbook.steps[currentStep];
  const isFinished = currentStep >= playbook.steps.length;

  const handleOptionSelect = (optionId: string) => {
    if (feedback[currentStep]?.correct) return; // Already passed this step
    
    const opt = step.options.find(o => o.id === optionId);
    if (!opt) return;

    setSelections(prev => ({ ...prev, [currentStep]: optionId }));
    
    setFeedback(prev => ({
      ...prev,
      [currentStep]: {
        correct: opt.isCorrect,
        msg: opt.explanation,
        evidence: opt.evidenceToReveal
      }
    }));
  };

  const handleNextStep = () => {
    if (currentStep < playbook.steps.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      // Complete
      setCurrentStep(prev => prev + 1);
    }
  };
  
  if (isFinished) {
    return (
      <div className="glass-panel p-6 space-y-4">
        <div className="flex items-center gap-3 text-success mb-2">
          <CheckCircle2 size={24} />
          <h3 className="text-[16px] font-medium">Playbook Completed</h3>
        </div>
        <p className="text-[13px] text-muted">You have successfully navigated the investigation playbook.</p>
        <button 
          onClick={() => onComplete(`[PLAYBOOK COMPLETED]\nRule: ${playbook.rule_id}\nResult: Analyst successfully completed guided investigation steps.`)}
          className="btn-primary px-6 mt-4"
        >
          Attach to Notes & Proceed
        </button>
      </div>
    );
  }

  const currentFeedback = feedback[currentStep];

  return (
    <div className="glass-panel p-6 space-y-6 animate-in fade-in">
      <div>
        <div className="text-[10px] text-primary font-mono uppercase tracking-widest mb-2">
          Step {currentStep + 1} of {playbook.steps.length}
        </div>
        <h3 className="text-[15px] text-white font-medium mb-4">{step.question}</h3>
      </div>

      <div className="space-y-3">
        {step.options.map((opt) => {
          const isSelected = selections[currentStep] === opt.id;
          let borderClass = 'border-white/10 hover:border-primary/50';
          if (isSelected) {
            borderClass = currentFeedback?.correct ? 'border-success/50 bg-success/10' : 'border-critical/50 bg-critical/10';
          }
          
          return (
            <button
              key={opt.id}
              onClick={() => handleOptionSelect(opt.id)}
              disabled={currentFeedback?.correct}
              className={`w-full text-left p-4 rounded-xl border transition-all flex items-start gap-3 ${borderClass} ${currentFeedback?.correct && !isSelected ? 'opacity-50' : ''}`}
            >
              <div className={`w-6 h-6 shrink-0 rounded-full border flex items-center justify-center text-[11px] font-bold ${isSelected ? (currentFeedback?.correct ? 'border-success text-success bg-success/20' : 'border-critical text-critical bg-critical/20') : 'border-white/20 text-white/50'}`}>
                {opt.id}
              </div>
              <div className="text-[13px] text-white/90 mt-0.5 leading-relaxed">
                {opt.text}
              </div>
            </button>
          );
        })}
      </div>

      {currentFeedback && (
        <div className={`p-4 rounded-xl border ${currentFeedback.correct ? 'bg-success/10 border-success/30' : 'bg-critical/10 border-critical/30'} animate-in slide-in-from-top-2`}>
          <div className="flex items-start gap-3">
            {currentFeedback.correct ? <CheckCircle2 className="text-success mt-0.5" size={16} /> : <XCircle className="text-critical mt-0.5" size={16} />}
            <div>
              <div className={`text-[13px] font-medium mb-1 ${currentFeedback.correct ? 'text-success' : 'text-critical'}`}>
                {currentFeedback.correct ? 'Correct Action' : 'Incorrect Action'}
              </div>
              <div className="text-[13px] text-white/80 leading-relaxed mb-3">
                {currentFeedback.msg}
              </div>
              
              {currentFeedback.correct && currentFeedback.evidence && (
                <div className="mt-3 bg-black/40 p-3 rounded-lg border border-white/5">
                  <div className="text-[10px] text-primary uppercase tracking-widest font-bold mb-1 flex items-center gap-1">
                    <Shield size={10} /> REVEALED EVIDENCE
                  </div>
                  <div className="text-[12px] text-white/90 font-mono">
                    {currentFeedback.evidence}
                  </div>
                </div>
              )}
              
              {currentFeedback.correct && (
                <button 
                  onClick={handleNextStep}
                  className="mt-4 px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded text-[12px] font-medium transition-colors flex items-center gap-2"
                >
                  Next Step <ChevronRight size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
