import { MCQ, MCQOption } from './items/MCQ';
import { Cloze, ClozeBlank } from './items/Cloze';
import { ScanUpload } from './items/ScanUpload';
import { Recorder } from './Recorder';

export interface BaseItem {
  id: string;
  type: 'mcq' | 'cloze' | 'recording' | 'scan-upload';
  [key: string]: any;
}

export interface ItemRendererProps {
  item: BaseItem;
  attemptId: string;
  onSubmit: (itemId: string, response: any, isCorrect?: boolean) => void;
  disabled?: boolean;
}

export function ItemRenderer({ item, attemptId, onSubmit, disabled }: ItemRendererProps) {
  const handleSubmit = (response: any, isCorrect?: boolean) => {
    onSubmit(item.id, response, isCorrect);
  };

  switch (item.type) {
    case 'mcq':
      return (
        <MCQ
          id={item.id}
          question={item.question}
          passage={item.passage}
          options={item.options as MCQOption[]}
          explanation={item.explanation}
          onSubmit={(answer, isCorrect) => handleSubmit(answer, isCorrect)}
          disabled={disabled}
        />
      );

    case 'cloze':
      return (
        <Cloze
          id={item.id}
          text={item.text}
          blanks={item.blanks as ClozeBlank[]}
          onSubmit={(answers, score) => handleSubmit({ answers, score }, score >= 70)}
          disabled={disabled}
        />
      );

    case 'recording':
      return (
        <div style={{
          padding: '1.5rem',
          backgroundColor: '#f8f9fa',
          borderRadius: '12px',
          marginBottom: '1rem'
        }}>
          <h3>{item.title || 'Recording Exercise'}</h3>
          <p style={{ marginBottom: '1rem' }}>{item.instructions}</p>
          <Recorder
            attemptId={attemptId}
            itemId={item.id}
            onComplete={(pauseRatio, storageKey) =>
              handleSubmit({ pauseRatio, storageKey }, true)
            }
          />
        </div>
      );

    case 'scan-upload':
      return (
        <ScanUpload
          id={item.id}
          title={item.title}
          instructions={item.instructions}
          attemptId={attemptId}
          requirements={item.requirements}
          onSubmit={(storageKey, success) =>
            handleSubmit({ storageKey }, success)
          }
          disabled={disabled}
        />
      );

    default:
      return (
        <div style={{
          padding: '1rem',
          backgroundColor: '#fff3cd',
          borderRadius: '8px',
          border: '1px solid #ffc107'
        }}>
          <p>Unknown item type: {item.type}</p>
        </div>
      );
  }
}