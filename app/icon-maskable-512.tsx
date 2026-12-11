import { ImageResponse } from 'next/og'

export const runtime = 'edge'
export const size = { width: 512, height: 512 }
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
          background: '#0B2E26',
          padding: '20%',
        }}
      >
        <img
          src="https://www.zamzaminvest.com/zamzam-logo.png"
          alt="Zamzam Invest Logo"
          width="307"
          height="307"
        />
      </div>
    ),
    {
      ...size,
    }
  )
}
