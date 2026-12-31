package com.luvloop.widget;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class SessionStore {
    private static final String PREFS = "luvloop_secure";
    private static final String KEY_ALIAS = "luvloop_widget_session_key";
    private static final String SESSION_KEY = "session";

    private SessionStore() {}

    static synchronized void save(Context context, String cookie) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, getKey());
        byte[] iv = cipher.getIV();
        byte[] encrypted = cipher.doFinal(cookie.getBytes(StandardCharsets.UTF_8));
        ByteBuffer output = ByteBuffer.allocate(1 + iv.length + encrypted.length);
        output.put((byte) iv.length).put(iv).put(encrypted);
        prefs(context).edit().putString(SESSION_KEY, Base64.encodeToString(output.array(), Base64.NO_WRAP)).apply();
    }

    static synchronized String read(Context context) {
        String encoded = prefs(context).getString(SESSION_KEY, null);
        if (encoded == null) return null;
        try {
            byte[] bytes = Base64.decode(encoded, Base64.NO_WRAP);
            ByteBuffer input = ByteBuffer.wrap(bytes);
            int ivLength = input.get() & 0xff;
            if (ivLength != 12 || input.remaining() <= ivLength) throw new IllegalStateException("Invalid session data.");
            byte[] iv = new byte[ivLength];
            input.get(iv);
            byte[] encrypted = new byte[input.remaining()];
            input.get(encrypted);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, getKey(), new GCMParameterSpec(128, iv));
            return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
        } catch (Exception error) {
            clear(context);
            return null;
        }
    }

    static void clear(Context context) { prefs(context).edit().remove(SESSION_KEY).apply(); }

    private static SharedPreferences prefs(Context context) { return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    private static SecretKey getKey() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(KEY_ALIAS)) return (SecretKey) store.getKey(KEY_ALIAS, null);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build());
        return generator.generateKey();
    }
}
