"use client";

import { SegmentedControl } from "@seed-design/react";
import Link from "next/link";
import { useState } from "react";
import { Code } from "@/portal/Code";
import styles from "./Docs.module.css";
import {
  addressOf,
  type Endpoint,
  exampleOf,
  LANGUAGES,
  type Language,
  sampleOf,
} from "./endpoints";

/** 조회 하나의 주소, 보낼 값, 예제, 응답. */
export function EndpointDoc({ endpoint, base }: { endpoint: Endpoint; base: string }) {
  const [language, setLanguage] = useState<Language>("curl");
  const { title, path, params, fields } = endpoint;
  const values = Object.fromEntries(
    params.map((param) => [param.name, param.example ?? (param.required ? "ID" : "")]),
  );
  return (
    <article id={endpoint.id} className={styles.endpoint}>
      <div className={styles.text}>
        <h3 className="t6Bold">{title}</h3>
        <p className={styles.path}>
          <strong>GET</strong> <code>{path}</code>
        </p>
        {endpoint.description && <p className="t5Regular">{endpoint.description}</p>}
        {params.length > 0 && (
          <dl className={`t4Regular ${styles.values}`} aria-label={`${title}에 보낼 값`}>
            {params.map((param) => (
              <div key={param.name}>
                <dt>
                  <code>{param.name}</code>
                  {param.required && <span className="t3Bold"> 필수</span>}
                </dt>
                <dd>{param.description}</dd>
              </div>
            ))}
          </dl>
        )}
        {fields.length > 0 && (
          <details className={styles.fields}>
            <summary className="t4Bold">응답 값 설명</summary>
            <dl className={`t4Regular ${styles.values}`}>
              {fields.map(([name, description]) => (
                <div key={name}>
                  <dt>
                    <code>{name}</code>
                  </dt>
                  <dd>{description}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}
        <Link href={`/try?api=${endpoint.id}`} className={`t4Bold ${styles.try}`}>
          시험해 보기
        </Link>
      </div>
      <div className={styles.examples}>
        <SegmentedControl.Root
          aria-label={`${title} 예제 언어`}
          value={language}
          onValueChange={(value) => setLanguage(value as Language)}
        >
          <SegmentedControl.Indicator />
          {Object.entries(LANGUAGES).map(([value, label]) => (
            <SegmentedControl.Item key={value} value={value}>
              <SegmentedControl.ItemHiddenInput />
              {label}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl.Root>
        <Code label={`${title} 요청 예제`} copy>
          {exampleOf(language, `${base}${addressOf(endpoint, values)}`)}
        </Code>
        <Code label={`${title} 응답 예`}>{sampleOf(endpoint)}</Code>
      </div>
    </article>
  );
}
