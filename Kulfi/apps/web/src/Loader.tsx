import { useTranslation } from "react-i18next";
export function Loader({ small = false }: { small?: boolean }) {
  const { t } = useTranslation();
  return (
    <picture className={small ? "kulfiMini" : "kulfiLoader"} role="status">
      <source media="(prefers-reduced-motion: reduce)" srcSet="/mark.svg" />
      <img src="/melting-v2.gif" alt={t("checking")} />
    </picture>
  );
}
