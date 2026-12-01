import { ImageResponse } from 'next/og'

export const runtime = 'edge'
export const size = { width: 192, height: 192 }
export const contentType = 'image/png'

export default async function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        }}
      >
        <img
          src="https://zamzaminvest.com/zamzam-logo.png"
          alt="Zamzam Invest Logo"
          width="192"
          height="192"
        />
      </div>
    ),
    {
      ...size,
    }
  )
}
