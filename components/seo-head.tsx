"use client"

import Head from "next/head"

interface SEOHeadProps {
  title?: string
  description?: string
  image?: string
  url?: string
}

export function SEOHead({
  title = "Zamzam Invest - Investment Platform",
  description = "Invest once in Zamzam Invest\u2019s pooled Dubai businesses \u2014 Property, Mobile & Electronics Trading, Trading Fund and Perfumes. Expected target return 60% to 120% over 60 days depending on your tier; returns are not guaranteed and capital is at risk.",
  image = "/zamzam-logo.png",
  url = "https://zamzaminvest.com",
}: SEOHeadProps) {
  return (
    <Head>
      {/* Enhanced Logo Recognition */}
      <link rel="icon" type="image/svg+xml" href="/favicon.png" />
      <link rel="alternate icon" href="/favicon.ico" />
      <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
      <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
      <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
      <link rel="mask-icon" href="/safari-pinned-tab.png" color="#2563eb" />

      {/* Google Logo Recognition */}
      <meta property="og:logo" content={`${url}/zamzam-logo.png`} />
      <meta name="logo" content={`${url}/zamzam-logo.png`} />

      {/* Enhanced Open Graph */}
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={`${url}${image}`} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content="Zamzam Invest - Investment Platform" />
      <meta property="og:url" content={url} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="Zamzam Invest" />

      {/* Twitter Cards */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:site" content="@zamzaminvest" />
      <meta name="twitter:creator" content="@zamzaminvest" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={`${url}${image}`} />

      {/* Brand Recognition */}
      <meta name="application-name" content="Zamzam Invest" />
      <meta name="apple-mobile-web-app-title" content="Zamzam Invest" />
      <meta name="msapplication-TileColor" content="#2563eb" />
      <meta name="theme-color" content="#f8fafc" media="(prefers-color-scheme: light)" />
      <meta name="theme-color" content="#0b0f1a" media="(prefers-color-scheme: dark)" />
    </Head>
  )
}
