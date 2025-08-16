import { NextRequest, NextResponse } from 'next/server'

// Dynamic import function for Word document processing
async function loadMammoth() {
  try {
    const mammoth = await import('mammoth')
    return mammoth
  } catch (error) {
    console.error('[v0] Failed to load mammoth:', error)
    throw new Error('Word document parsing library not available')
  }
}

export async function GET() {
  return NextResponse.json({
    status: 'OK',
    message: 'Text extraction API is running',
    supportedTypes: ['application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'],
    note: 'PDF support temporarily disabled due to compatibility issues'
  })
}

export async function POST(request: NextRequest) {
  try {
    console.log('[v0] Text extraction API called')
    
    const formData = await request.formData()
    const file = formData.get('file') as File
    
    if (!file) {
      console.log('[v0] No file provided in request')
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      )
    }

    console.log('[v0] Processing file:', {
      name: file.name,
      type: file.type,
      size: file.size,
    })

    // Check file size (limit to 10MB)
    if (file.size > 10 * 1024 * 1024) {
      console.log('[v0] File too large:', file.size)
      return NextResponse.json(
        { error: 'File too large. Please upload files smaller than 10MB.' },
        { status: 400 }
      )
    }

    // Handle PDF files with a helpful message
    if (file.type === 'application/pdf') {
      console.log('[v0] PDF file detected - providing conversion suggestion')
      return NextResponse.json(
        { 
          error: 'PDF processing is temporarily unavailable due to library compatibility issues.',
          suggestion: 'Please convert your PDF to a Word document (.docx) or copy and paste the text directly into the text area.',
          details: 'We are working on fixing PDF support. For now, please use DOCX files or manual text input.'
        },
        { status: 400 }
      )
    }

    // Validate file type for supported formats
    const allowedTypes = [
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]

    if (!allowedTypes.includes(file.type)) {
      console.log('[v0] Invalid file type:', file.type)
      return NextResponse.json(
        { error: `Unsupported file type: ${file.type}. Please upload DOC or DOCX files, or use the text input area.` },
        { status: 400 }
      )
    }

    // Extract text from DOC/DOCX files
    let extractedText = ''

    try {
      if (
        file.type === 'application/msword' || 
        file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ) {
        // Handle DOC/DOCX files
        console.log('[v0] Processing DOC/DOCX file')
        
        const mammoth = await loadMammoth()
        const arrayBuffer = await file.arrayBuffer()
        
        if (arrayBuffer.byteLength === 0) {
          throw new Error('Document file appears to be empty')
        }
        
        const buffer = Buffer.from(arrayBuffer)
        const result = await mammoth.extractRawText({ buffer })
        extractedText = result.value
        
        if (result.messages && result.messages.length > 0) {
          console.log('[v0] Mammoth processing messages:', result.messages.length)
          // Check for critical errors
          const errors = result.messages.filter((msg: any) => msg.type === 'error')
          if (errors.length > 0) {
            console.warn('[v0] Mammoth errors found:', errors.length)
          }
        }
        
        console.log('[v0] DOC/DOCX text extracted, length:', extractedText.length)
      }

      // Clean up the extracted text
      if (extractedText) {
        extractedText = extractedText
          .replace(/\r\n/g, '\n')  // Normalize line endings
          .replace(/\n\s*\n/g, '\n\n')  // Remove excessive blank lines
          .trim()

        console.log('[v0] Text cleanup completed, final length:', extractedText.length)
      }

      // Validate extracted content
      if (!extractedText || extractedText.length === 0) {
        return NextResponse.json(
          { error: 'No text could be extracted from the file. The document might be empty, image-only, or corrupted.' },
          { status: 400 }
        )
      }

      if (extractedText.length < 10) {
        return NextResponse.json(
          { error: 'Very little text was extracted. Please check if the document contains readable text.' },
          { status: 400 }
        )
      }

      console.log('[v0] Text extraction successful')

      return NextResponse.json({
        success: true,
        text: extractedText,
        fileName: file.name,
        fileType: file.type,
        extractedLength: extractedText.length
      })

    } catch (extractionError) {
      console.error('[v0] Text extraction error:', extractionError)
      
      // Handle different types of errors
      if (extractionError instanceof Error) {
        // If libraries aren't available, provide a helpful fallback
        if (extractionError.message.includes('library not available')) {
          return NextResponse.json(
            { 
              error: 'Text extraction libraries are not properly installed.',
              details: extractionError.message,
              suggestion: 'Please try copying and pasting your text directly into the text area.'
            },
            { status: 500 }
          )
        }
        
        // Handle file parsing errors
        if (extractionError.message.includes('empty') || extractionError.message.includes('corrupted')) {
          return NextResponse.json(
            { 
              error: extractionError.message,
              details: 'Please check if the file is valid and contains readable text',
              suggestion: 'Try saving the document in a different format or copy the text manually.'
            },
            { status: 400 }
          )
        }
      }
      
      // For other extraction errors
      return NextResponse.json(
        { 
          error: 'Failed to extract text from the file',
          details: extractionError instanceof Error ? extractionError.message : 'Unknown extraction error',
          suggestion: 'Please try copying and pasting your text directly into the text area.'
        },
        { status: 500 }
      )
    }

  } catch (error) {
    console.error('[v0] File processing error:', error)
    
    return NextResponse.json(
      {
        error: 'Failed to process the uploaded file',
        details: error instanceof Error ? error.message : 'Unknown error',
        suggestion: 'Please try copying and pasting your text directly into the text area.'
      },
      { status: 500 }
    )
  }
}