import styles from "./GithubLink.module.css";

/** 개발자의 GitHub 화면을 새 창으로 연다. */
export const GithubLink = ({ login }: { login: string }) => (
  <a
    className={styles.link}
    href={`https://github.com/${encodeURIComponent(login)}`}
    target="_blank"
    rel="noopener noreferrer"
  >
    github.com/{login}
  </a>
);
