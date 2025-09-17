# 🚀 Fluidez Deployment Guide

Complete guide to deploy Fluidez to production with Vercel (frontend) and VPS/Cloud (worker).

## Prerequisites

- Vercel account
- Supabase project
- VPS or cloud instance (for worker)
- Domain name (optional)

## 1️⃣ Supabase Setup

### Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Save your credentials:
   - Project URL: `https://[project-ref].supabase.co`
   - Anon Key: For frontend
   - Service Role Key: For workers (keep secret!)

### Database Setup

1. Go to SQL Editor in Supabase Dashboard
2. Run the main schema:
   ```sql
   -- Copy contents of database_schema.sql
   ```

3. Run production policies:
   ```sql
   -- Copy contents of supabase/migrations/002_production_policies.sql
   ```

### Storage Setup

1. Go to Storage in Supabase Dashboard
2. Create buckets:
   - `artifacts` - For audio recordings
   - `scans` - For image uploads
3. Set bucket policies to "Public" or configure RLS

### Enable Realtime

1. Go to Database → Replication
2. Enable replication for `events` table
3. Select "INSERT" events

### Edge Functions

1. Deploy the sign-upload function:
   ```bash
   cd supabase/functions
   supabase functions deploy sign-upload
   ```

## 2️⃣ Frontend Deployment (Vercel)

### Method A: Vercel CLI

1. Install Vercel CLI:
   ```bash
   npm i -g vercel
   ```

2. Deploy:
   ```bash
   cd /path/to/fluidez
   vercel --prod
   ```

3. Follow prompts to link/create project

### Method B: GitHub Integration

1. Push code to GitHub:
   ```bash
   git remote add origin https://github.com/yourusername/fluidez.git
   git push -u origin master
   ```

2. Go to [vercel.com/new](https://vercel.com/new)
3. Import GitHub repository
4. Configure:
   - Framework: Vite
   - Build Command: `npm run build`
   - Output Directory: `dist`

### Environment Variables

In Vercel Dashboard → Settings → Environment Variables:

```bash
VITE_SUPABASE_URL=https://[project-ref].supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...[your-anon-key]
```

### Custom Domain (Optional)

1. Go to Vercel Dashboard → Settings → Domains
2. Add your domain
3. Update DNS records as instructed

## 3️⃣ Worker Deployment

### Option A: VPS Deployment (DigitalOcean/Linode/AWS EC2)

#### Setup Server

1. Create Ubuntu 22.04 instance (minimum 2GB RAM)
2. SSH into server:
   ```bash
   ssh root@your-server-ip
   ```

3. Install Docker:
   ```bash
   curl -fsSL https://get.docker.com -o get-docker.sh
   sudo sh get-docker.sh
   sudo usermod -aG docker ubuntu
   ```

4. Install Docker Compose:
   ```bash
   sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
   sudo chmod +x /usr/local/bin/docker-compose
   ```

#### Deploy Worker

1. On your local machine, prepare files:
   ```bash
   cd workers/whisper-worker
   cp .env.example .env.production
   # Edit .env.production with your Supabase credentials
   ```

2. Deploy using script:
   ```bash
   chmod +x deploy.sh
   ./deploy.sh your-server-ip ubuntu
   ```

3. Or manually:
   ```bash
   # Copy files to server
   scp -r . ubuntu@your-server-ip:/opt/fluidez-worker
   
   # SSH and start
   ssh ubuntu@your-server-ip
   cd /opt/fluidez-worker
   docker-compose -f docker-compose.prod.yml up -d
   ```

4. Setup as systemd service (optional):
   ```bash
   sudo cp fluidez-worker.service /etc/systemd/system/
   sudo systemctl enable fluidez-worker
   sudo systemctl start fluidez-worker
   ```

### Option B: Modal.com Deployment

1. Install Modal:
   ```bash
   pip install modal
   modal token new
   ```

2. Create `modal_worker.py`:
   ```python
   import modal
   
   stub = modal.Stub("fluidez-whisper")
   image = modal.Image.from_dockerfile("./Dockerfile")
   
   @stub.function(
       image=image,
       secrets=[modal.Secret.from_name("supabase-creds")],
       schedule=modal.Period(seconds=30),
       cpu=2,
       memory=4096
   )
   def process_jobs():
       from worker import WhisperWorker
       worker = WhisperWorker()
       worker.process_batch()
   ```

3. Deploy:
   ```bash
   modal deploy modal_worker.py
   ```

### Option C: Railway.app Deployment

1. Create account at [railway.app](https://railway.app)
2. New Project → Deploy from GitHub
3. Select repository
4. Add environment variables
5. Deploy

## 4️⃣ Verification

### Test Frontend

1. Visit your Vercel URL: `https://fluidez-[username].vercel.app`
2. Open browser console for errors
3. Try creating an anonymous attempt

### Test Worker

1. Check worker logs:
   ```bash
   # VPS
   ssh ubuntu@your-server-ip
   docker-compose logs -f
   
   # Modal
   modal logs -f
   ```

2. Monitor Supabase:
   ```sql
   -- Check pending jobs
   SELECT * FROM processing_jobs 
   WHERE status = 'pending' 
   ORDER BY created_at DESC;
   
   -- Check completed jobs
   SELECT * FROM processing_jobs 
   WHERE status = 'completed' 
   ORDER BY completed_at DESC 
   LIMIT 10;
   ```

### End-to-End Test

1. Open app on phone/desktop
2. Start Speaking Practice
3. Record 20 seconds of audio
4. Check if transcription appears
5. View Results page

## 5️⃣ Production Checklist

### Security
- [ ] Supabase RLS policies enabled
- [ ] Service role key only on backend
- [ ] HTTPS enabled on Vercel
- [ ] Environment variables secured
- [ ] No sensitive data in git

### Performance
- [ ] Vercel caching configured
- [ ] Worker health checks enabled
- [ ] Database indexes created
- [ ] Storage CDN enabled

### Monitoring
- [ ] Error tracking (Sentry)
- [ ] Analytics (Google Analytics)
- [ ] Uptime monitoring
- [ ] Log aggregation

### Backup
- [ ] Database backups enabled
- [ ] Storage backups configured
- [ ] Worker logs persisted

## 6️⃣ Troubleshooting

### Frontend Issues

**CORS errors**:
- Check Supabase URL in env vars
- Verify Supabase project settings

**404 on routes**:
- Check `vercel.json` rewrites
- Verify SPA configuration

**Build failures**:
- Check Node version (use 18+)
- Clear cache: `vercel --force`

### Worker Issues

**Not processing jobs**:
- Check Supabase credentials
- Verify network connectivity
- Check Docker logs

**Out of memory**:
- Use smaller Whisper model
- Increase server RAM
- Reduce batch size

**Slow processing**:
- Consider GPU instance
- Use `tiny` or `base` model
- Optimize Docker resources

### Database Issues

**RLS blocking access**:
- Check policies in SQL editor
- Test with service role key
- Verify auth setup

**Realtime not working**:
- Enable replication on tables
- Check WebSocket connection
- Verify anon key permissions

## 7️⃣ Scaling Considerations

### Frontend
- Vercel auto-scales
- Consider CDN for assets
- Implement code splitting

### Worker
- Multiple worker instances
- Queue system (Redis/RabbitMQ)
- GPU instances for speed
- Kubernetes for orchestration

### Database
- Connection pooling
- Read replicas
- Partitioning for events table
- Archive old data

## 8️⃣ Cost Estimation

### Monthly Costs (Estimate)

| Service | Free Tier | Basic | Scale |
|---------|-----------|-------|-------|
| Vercel | $0 (Hobby) | $20 (Pro) | Custom |
| Supabase | $0 (Free) | $25 (Pro) | $599+ |
| Worker VPS | - | $12 (2GB) | $48 (8GB) |
| Domain | - | $12/year | - |
| **Total** | **$0** | **~$57** | **$650+** |

### Free Tier Limits
- Vercel: 100GB bandwidth
- Supabase: 500MB database, 1GB storage
- Good for: ~1000 users/month

### Optimization Tips
- Use CDN for static assets
- Compress audio before upload
- Clean old data regularly
- Cache API responses

---

## 🎉 Congratulations!

Your Fluidez app is now live! Monitor the first few days closely and adjust resources as needed.

**Next Steps**:
1. Set up monitoring and alerts
2. Configure backups
3. Add custom domain
4. Optimize performance
5. Scale as needed