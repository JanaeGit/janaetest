-- Apply once after verifying the notes column. Existing rows keep their original status.
ALTER TABLE appointments ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
ALTER TABLE appointments ADD COLUMN actor TEXT NOT NULL DEFAULT 'website';
ALTER TABLE appointments ADD COLUMN pending INTEGER NOT NULL DEFAULT 0;
CREATE TABLE hours(day INTEGER PRIMARY KEY,opens INTEGER,closes INTEGER);
INSERT INTO hours VALUES(0,0,0),(1,9,19),(2,9,19),(3,9,19),(4,9,19),(5,9,19),(6,0,0);
CREATE TABLE blocks(id TEXT PRIMARY KEY,starts TEXT NOT NULL,ends TEXT NOT NULL,reason TEXT,actor TEXT,CHECK(starts<ends));
CREATE TABLE history(seq INTEGER PRIMARY KEY,appointment TEXT,status TEXT,day TEXT,slot TEXT,actor TEXT,stamp TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX by_visit ON history(appointment,seq);
INSERT INTO history(appointment,status,day,slot,actor)
 SELECT id,status,date,time,'legacy snapshot' FROM appointments;
CREATE TRIGGER keep_history BEFORE DELETE ON history BEGIN SELECT RAISE(ABORT,'immutable'); END;
CREATE TRIGGER freeze_history BEFORE UPDATE ON history BEGIN SELECT RAISE(ABORT,'immutable'); END;
CREATE TRIGGER record_booking AFTER INSERT ON appointments BEGIN
 INSERT INTO history(appointment,status,day,slot,actor) VALUES(NEW.id,NEW.status,NEW.date,NEW.time,NEW.actor);
END;
CREATE TRIGGER record_change AFTER UPDATE OF status,date,time ON appointments BEGIN
 INSERT INTO history(appointment,status,day,slot,actor) VALUES(NEW.id,NEW.status,NEW.date,NEW.time,NEW.actor);
END;
CREATE TRIGGER block_guard BEFORE INSERT ON blocks BEGIN
 SELECT RAISE(ABORT,'conflict') WHERE EXISTS(SELECT 1 FROM appointments WHERE status!='cancelled'
 AND date||'T'||time<NEW.ends AND strftime('%Y-%m-%dT%H:%M',date||'T'||time,'+1 hour')>NEW.starts)
 OR EXISTS(SELECT 1 FROM blocks WHERE starts<NEW.ends AND ends>NEW.starts);
END;
CREATE TRIGGER guard_0 BEFORE INSERT ON appointments
WHEN NEW.status!='cancelled' BEGIN
 SELECT RAISE(ABORT,'conflict') WHERE EXISTS(SELECT 1 FROM appointments
 WHERE date=NEW.date AND time=NEW.time AND status!='cancelled' AND id!=NEW.id)
 OR EXISTS(SELECT 1 FROM blocks WHERE starts<strftime('%Y-%m-%dT%H:%M',NEW.date||'T'||NEW.time,'+1 hour')
 AND ends>NEW.date||'T'||NEW.time)
;
 SELECT RAISE(ABORT,'conflict') WHERE NOT EXISTS(
 SELECT 1 FROM hours WHERE day=CAST(strftime('%w',NEW.date) AS INTEGER)
 AND NEW.time>=printf('%02d:00',opens) AND NEW.time<printf('%02d:00',closes) AND substr(NEW.time,3)=':00');
END;
CREATE TRIGGER guard_1 BEFORE UPDATE OF status,date,time ON appointments
WHEN NEW.status!='cancelled' BEGIN
 SELECT RAISE(ABORT,'conflict') WHERE EXISTS(SELECT 1 FROM appointments
 WHERE date=NEW.date AND time=NEW.time AND status!='cancelled' AND id!=NEW.id)
 OR EXISTS(SELECT 1 FROM blocks WHERE starts<strftime('%Y-%m-%dT%H:%M',NEW.date||'T'||NEW.time,'+1 hour')
 AND ends>NEW.date||'T'||NEW.time)
 AND 1=1;
 SELECT RAISE(ABORT,'conflict') WHERE (OLD.status='cancelled' OR OLD.date!=NEW.date OR OLD.time!=NEW.time) AND NOT EXISTS(
 SELECT 1 FROM hours WHERE day=CAST(strftime('%w',NEW.date) AS INTEGER)
 AND NEW.time>=printf('%02d:00',opens) AND NEW.time<printf('%02d:00',closes) AND substr(NEW.time,3)=':00');
END;
CREATE TABLE used_grants(nonce TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE INDEX grant_expiry ON used_grants(expires);