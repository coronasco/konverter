'use client'

import { useState } from 'react'
import { normalizeHttpUrl } from '@/lib/tool-transformations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Copy, Link2, ExternalLink, Loader2, QrCode, Twitter, Facebook, Linkedin, MessageCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'

export default function UrlShortener() {
  const [inputUrl, setInputUrl] = useState('')
  const [shortUrl, setShortUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const router = useRouter()

  const handleShorten = async () => {
    setError('')
    setShortUrl('')
    setCopied(false)
    if (!inputUrl.trim()) {
      setError('Please enter a valid URL.')
      return
    }
    setLoading(true)
    try {
      const normalized = normalizeHttpUrl(inputUrl)
      const response = await fetch(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(normalized)}`, { signal: AbortSignal.timeout(15000) })
      if (response.ok) {
        const shortUrlResult = normalizeHttpUrl(await response.text())
        if (new URL(shortUrlResult).hostname !== 'tinyurl.com') throw new Error('The shortening provider did not return a valid TinyURL link.')
        setShortUrl(shortUrlResult)
      } else {
        setError('Failed to shorten URL. Please try again.')
      }
    } catch (error) {
      setError(error instanceof Error && error.name === 'TimeoutError' ? 'The provider timed out. Please try again later.' : 'Unable to shorten this link. Check that it starts with https://; TinyURL may also be temporarily unavailable.')
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = async () => {
    if (!shortUrl) return
    try {
      await navigator.clipboard.writeText(shortUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Failed to copy URL.')
    }
  }

  const handleShare = (platform: string) => {
    if (!shortUrl) return
    
    const text = `Check out this link: ${shortUrl}`
    let shareUrl = ''
    
    switch (platform) {
      case 'twitter':
        shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`
        break
      case 'facebook':
        shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shortUrl)}`
        break
      case 'linkedin':
        shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shortUrl)}`
        break
      case 'whatsapp':
        shareUrl = `https://wa.me/?text=${encodeURIComponent(text)}`
        break
    }
    
    if (shareUrl) {
      window.open(shareUrl, '_blank', 'noopener,noreferrer,width=600,height=400')
    }
  }

  const handleQrCodeRedirect = () => {
    if (!shortUrl) return
    // Redirecționează către pagina QR Code Generator cu URL-ul pre-completat
    const qrUrl = `/qr-generator?url=${encodeURIComponent(shortUrl)}`
    router.push(qrUrl)
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <Card className="max-w-xl mx-auto">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5" />
            Shorten a URL
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="url">URL Address</Label>
            <Input
              id="url"
              type="url"
              placeholder="https://example.com/article"
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              disabled={loading}
            />
          </div>
          <p className="text-xs leading-5 text-muted-foreground">Shortening sends this URL to TinyURL, an external service. No click analytics or custom aliases are provided here.</p>
          <Button onClick={handleShorten} className="w-full" disabled={loading || !inputUrl.trim()}>
            {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Link2 className="h-4 w-4 mr-2" />}
            Shorten URL
          </Button>
          {error && <p role="alert" className="text-red-600 text-sm mt-2">{error}</p>}
          
          {shortUrl && (
            <div className="space-y-4 mt-4 p-4 bg-muted/50 rounded-lg">
              <div className="flex flex-col items-center gap-2">
                <a 
                  href={shortUrl} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="text-blue-400 underline flex items-center gap-1"
                >
                  {shortUrl}
                  <ExternalLink className="h-4 w-4" />
                </a>
                <Button onClick={handleCopy} variant="outline" size="sm" className="flex items-center gap-2">
                  {copied ? null : <Copy className="h-4 w-4" />}
                  {copied ? 'Copied!' : 'Copy URL'}
                </Button>
              </div>

              {/* QR Code Button */}
              <div className="flex justify-center">
                <Button 
                  onClick={handleQrCodeRedirect} 
                  variant="outline" 
                  size="sm" 
                  className="flex items-center gap-2"
                >
                  <QrCode className="h-4 w-4" />
                  Generate QR Code
                </Button>
              </div>

              {/* Share Buttons */}
              <div className="flex justify-center gap-2">
                <Button
                  onClick={() => handleShare('twitter')}
                  aria-label="Share on Twitter"
                  variant="outline"
                  size="sm"
                  className="flex items-center gap-1"
                >
                  <Twitter className="h-3 w-3" />
                </Button>
                <Button
                  onClick={() => handleShare('facebook')}
                  aria-label="Share on Facebook"
                  variant="outline"
                  size="sm"
                  className="flex items-center gap-1"
                >
                  <Facebook className="h-3 w-3" />
                </Button>
                <Button
                  onClick={() => handleShare('linkedin')}
                  aria-label="Share on Linkedin"
                  variant="outline"
                  size="sm"
                  className="flex items-center gap-1"
                >
                  <Linkedin className="h-3 w-3" />
                </Button>
                <Button
                  onClick={() => handleShare('whatsapp')}
                  aria-label="Share on Whatsapp"
                  variant="outline"
                  size="sm"
                  className="flex items-center gap-1"
                >
                  <MessageCircle className="h-3 w-3" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Features */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-3">
              <Link2 className="h-6 w-6 text-pink-600" />
              <h3 className="font-semibold">Quick Shortening</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Shorten any URL instantly with our reliable TinyURL integration. No registration required.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-3">
              <QrCode className="h-6 w-6 text-blue-400" />
              <h3 className="font-semibold">QR Code Generation</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Generate QR codes for your shortened URLs with our advanced QR code generator tool.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-3">
              <MessageCircle className="h-6 w-6 text-green-400" />
              <h3 className="font-semibold">Easy Sharing</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Share your shortened URLs directly on social media platforms with one click.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
} 
