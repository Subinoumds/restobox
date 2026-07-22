-- ============================================================
-- Miamboxd — Script SQL d'injection de données démonstration
-- Utilisez ce script dans l'Éditeur SQL Supabase pour remplir l'app
-- avec de vraies photos, avis et utilisateurs pour vos screenshots.
-- ============================================================

-- 1. CRÉATION DES FAUX UTILISATEURS AUTH
INSERT INTO auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, role, aud)
VALUES 
  ('11111111-1111-4111-a111-111111111111', '00000000-0000-0000-0000-000000000000', 'demo_alex@miamboxd.app', '$2a$10$abcdefghijklmnopqrstuu', now(), '{"provider":"email","providers":["email"]}', '{"pseudo":"AlexGourmet","main_city":"Paris"}', now(), now(), 'authenticated', 'authenticated'),
  ('22222222-2222-4222-a222-222222222222', '00000000-0000-0000-0000-000000000000', 'demo_sophie@miamboxd.app', '$2a$10$abcdefghijklmnopqrstuu', now(), '{"provider":"email","providers":["email"]}', '{"pseudo":"SophieFoodie","main_city":"Paris"}', now(), now(), 'authenticated', 'authenticated'),
  ('33333333-3333-4333-a333-333333333333', '00000000-0000-0000-0000-000000000000', 'demo_lucas@miamboxd.app', '$2a$10$abcdefghijklmnopqrstuu', now(), '{"provider":"email","providers":["email"]}', '{"pseudo":"LucasBistro","main_city":"Lyon"}', now(), now(), 'authenticated', 'authenticated'),
  ('44444444-4444-4444-a444-444444444444', '00000000-0000-0000-0000-000000000000', 'demo_camille@miamboxd.app', '$2a$10$abcdefghijklmnopqrstuu', now(), '{"provider":"email","providers":["email"]}', '{"pseudo":"CamilleTasty","main_city":"Bordeaux"}', now(), now(), 'authenticated', 'authenticated')
ON CONFLICT (id) DO NOTHING;

-- 2. CRÉATION / MISE À JOUR DES PROFILS
INSERT INTO public.profiles (id, pseudo, avatar_url, main_city, is_public)
VALUES
  ('11111111-1111-4111-a111-111111111111', 'AlexGourmet', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400', 'Paris', true),
  ('22222222-2222-4222-a222-222222222222', 'SophieFoodie', 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400', 'Paris', true),
  ('33333333-3333-4333-a333-333333333333', 'LucasBistro', 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=400', 'Lyon', true),
  ('44444444-4444-4444-a444-444444444444', 'CamilleTasty', 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=400', 'Bordeaux', true)
ON CONFLICT (id) DO UPDATE SET
  pseudo = EXCLUDED.pseudo,
  avatar_url = EXCLUDED.avatar_url,
  main_city = EXCLUDED.main_city,
  is_public = true;

-- 3. CRÉATION DES RESTAURANTS DE DÉMO
INSERT INTO public.restaurants (id, name, city, address, categories, photo_url, price_level, average_rating, validated_review_count, google_place_id)
VALUES
  ('77777777-7777-4777-a777-777777777771', 'Le Septime', 'Paris', '80 Rue de Charonne, 75011 Paris', ARRAY['Gastronomique', 'Bistrot'], 'https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c?w=800', 3, 4.8, 12, 'demo_place_septime'),
  ('77777777-7777-4777-a777-777777777772', 'Bouillon Chartier', 'Paris', '7 Rue du Faubourg Montmartre, 75009 Paris', ARRAY['Bistrot', 'Traditionnel'], 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800', 1, 4.5, 24, 'demo_place_chartier'),
  ('77777777-7777-4777-a777-777777777773', 'PNY Burger', 'Paris', '50 Rue du Faubourg Saint-Denis, 75010 Paris', ARRAY['Fast-food', 'Burgers'], 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800', 2, 4.7, 18, 'demo_place_pny'),
  ('77777777-7777-4777-a777-777777777774', 'Les Halles Paul Bocuse', 'Lyon', '102 Cours Lafayette, 69003 Lyon', ARRAY['Gastronomique', 'Bouchon'], 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800', 3, 4.9, 31, 'demo_place_bocuse'),
  ('77777777-7777-4777-a777-777777777775', 'L''Entrecôte', 'Bordeaux', '4 Cours 3 Juillet, 33000 Bordeaux', ARRAY['Brasserie', 'Viande'], 'https://images.unsplash.com/photo-1544025162-d76694265947?w=800', 2, 4.6, 15, 'demo_place_entrecote')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  photo_url = EXCLUDED.photo_url;

-- 4. CRÉATION DES VISITES / AVIS DÉMO VALIDÉS
INSERT INTO public.visits (id, user_id, restaurant_id, rating, review_text, receipt_photo_url, food_photo_url, food_photos, visibility, status, visited_at, is_anonymous)
VALUES
  ('88888888-8888-4888-a888-888888888881', '11111111-1111-4111-a111-111111111111', '77777777-7777-4777-a777-777777777771', 5.0, 'Une expérience gastronomique inoubliable ! Le menu dégustation accord mets et vins était d''une finesse incroyable. Service au sommet.', 'https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?w=400', 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800', ARRAY['https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800', 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=800'], 'public', 'valide', current_date - interval '2 days', false),
  ('88888888-8888-4888-a888-888888888882', '22222222-2222-4222-a222-222222222222', '77777777-7777-4777-a777-777777777773', 4.5, 'Meilleur smash burger de Paris ! Le pain brioché est ultra moelleux et les frites maison au cheddar sont à tomber par terre.', 'https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?w=400', 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800', ARRAY['https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800'], 'public', 'valide', current_date - interval '3 days', false),
  ('88888888-8888-4888-a888-888888888883', '33333333-3333-4333-a333-333333333333', '77777777-7777-4777-a777-777777777774', 5.0, 'Incontournable à Lyon ! Une quenelle de brochet d''exception et une ambiance bouchon inimitable.', 'https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?w=400', 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800', ARRAY['https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800'], 'public', 'valide', current_date - interval '5 days', false),
  ('88888888-8888-4888-a888-888888888884', '44444444-4444-4444-a444-444444444444', '77777777-7777-4777-a777-777777777775', 4.0, 'La sauce secrète de l''Entrecôte est toujours aussi divine. Filet tendre et frites à volonté !', 'https://images.unsplash.com/photo-1554415707-6e8cfc93fe23?w=400', 'https://images.unsplash.com/photo-1544025162-d76694265947?w=800', ARRAY['https://images.unsplash.com/photo-1544025162-d76694265947?w=800'], 'public', 'valide', current_date - interval '6 days', false)
ON CONFLICT (id) DO NOTHING;

-- 5. CRÉATION DES LIKES & ABONNEMENTS DÉMO
INSERT INTO public.likes (user_id, visit_id)
VALUES
  ('11111111-1111-4111-a111-111111111111', '88888888-8888-4888-a888-888888888882'),
  ('22222222-2222-4222-a222-222222222222', '88888888-8888-4888-a888-888888888881'),
  ('33333333-3333-4333-a333-333333333333', '88888888-8888-4888-a888-888888888881')
ON CONFLICT DO NOTHING;

INSERT INTO public.follows (follower_id, following_id)
VALUES
  ('11111111-1111-4111-a111-111111111111', '22222222-2222-4222-a222-222222222222'),
  ('22222222-2222-4222-a222-222222222222', '11111111-1111-4111-a111-111111111111')
ON CONFLICT DO NOTHING;
