import { type DpaDocument } from '@/settings/legal/types/Dpa';

import styles from './DpaDocumentPreview.module.css';

type DpaDocumentPreviewProps = {
  document: DpaDocument;
};

export const DpaDocumentPreview = ({ document }: DpaDocumentPreviewProps) => (
  // tabIndex makes the scrollable region focusable so keyboard-only users can
  // scroll the agreement with the arrow keys.
  <div
    className={styles.document}
    tabIndex={0}
    role="region"
    aria-label={document.title}
  >
    <h1 className={styles.title}>{document.title}</h1>
    <div className={styles.lastUpdated}>
      Last Updated: {document.lastUpdatedLabel}
    </div>
    {document.blocks.map((block, index) => {
      if (block.kind === 'heading') {
        return (
          <h2 className={styles.heading} key={index}>
            {block.text}
          </h2>
        );
      }

      if (block.kind === 'signatureField') {
        return (
          <div className={styles.signatureField} key={index}>
            <div className={styles.signatureLabel}>{block.label}</div>
            <div className={styles.signatureValue}>{block.value}</div>
          </div>
        );
      }

      return (
        <p className={styles.paragraph} key={index}>
          {block.text}
        </p>
      );
    })}
  </div>
);
