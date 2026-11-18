import { t, useLanguage } from '../lib/i18n'
import { fieldName } from '../lib/workspace'
import { Icon } from './WorkspaceUI'

export default function RecipientPreview({ disclosures, preview = false }: { disclosures: { attribute_name: string; attribute_value: string }[]; preview?: boolean }) {
  useLanguage()
  return <section className="recipient-document" aria-label={preview ? t("Recipient preview") : t("Disclosed information")}>
    <div className="recipient-document-top"><span className="record-icon"><Icon name="record"/></span><span>{preview ? t("Recipient preview") : t("Shared academic record")}</span><span className="document-corner" aria-hidden="true"/></div>
    <div className="recipient-document-body"><p className="eyebrow">{t("Selected information")}</p><h2>{preview ? t("What your recipient sees") : t("Disclosed attributes")}</h2>
      {disclosures.length ? <dl>{disclosures.map(attribute => <div key={attribute.attribute_name}><dt>{fieldName(attribute.attribute_name)}</dt><dd>{attribute.attribute_value}</dd></div>)}</dl> : <p className="preview-placeholder">{t("No attributes selected.")}</p>}
    </div><div className="recipient-document-footer"><Icon name="shield"/><span>{preview ? t("Only the selected attributes will be included.") : t("Only the attributes selected by the credential holder are shown.")}</span></div>
  </section>
}
