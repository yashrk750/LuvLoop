package com.luvloop.widget;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.YearMonth;
import java.time.format.TextStyle;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

final class WidgetApi {
    static final String BASE_URL = "https://luvloop-me.vercel.app";

    private WidgetApi() {}

    static String login(String email, String password) throws Exception {
        JSONObject body = new JSONObject().put("email", email).put("password", password).put("remember", true);
        HttpURLConnection connection = open("/api/login", "POST", null);
        connection.setDoOutput(true);
        connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
        try (OutputStream output = connection.getOutputStream()) {
            output.write(body.toString().getBytes(StandardCharsets.UTF_8));
        }
        int status = connection.getResponseCode();
        String response = read(status >= 400 ? connection.getErrorStream() : connection.getInputStream());
        if (status < 200 || status >= 300) throw apiError(response, "Could not sign in.");
        String cookie = connection.getHeaderField("Set-Cookie");
        connection.disconnect();
        if (cookie == null || !cookie.startsWith("luvloop=")) throw new IllegalStateException("The server did not return a LuvLoop session.");
        return cookie.substring(0, cookie.indexOf(';') >= 0 ? cookie.indexOf(';') : cookie.length());
    }

    static ScoreSnapshot fetch(String cookie) throws Exception {
        HttpURLConnection connection = open("/api/widget-state", "GET", cookie);
        int status = connection.getResponseCode();
        String response = read(status >= 400 ? connection.getErrorStream() : connection.getInputStream());
        connection.disconnect();
        if (status == 401) throw new IllegalStateException("Sign in again in the LuvLoop app.");
        if (status < 200 || status >= 300) throw apiError(response, "Could not refresh the score.");
        JSONObject root = new JSONObject(response);
        JSONObject user = root.getJSONObject("user");
        JSONArray partners = root.getJSONArray("partners");
        JSONArray scores = root.getJSONArray("scores");
        Map<Integer, Integer> scoreById = new HashMap<>();
        for (int i = 0; i < scores.length(); i++) {
            JSONObject row = scores.getJSONObject(i);
            scoreById.put(row.getInt("receiver_id"), row.getInt("current"));
        }
        int userId = user.getInt("id");
        ScoreSnapshot result = new ScoreSnapshot();
        JSONObject theme = root.optJSONObject("theme");
        if (theme != null) {
            result.accent = theme.optString("accent", "rose");
            result.photo = theme.isNull("photo") ? null : theme.optString("photo", null);
            result.themeUpdated = theme.optLong("updated", 0);
        }
        result.month = formatMonth(root.optString("month", ""));
        result.userName = user.optString("name", "You");
        result.userScore = scoreById.getOrDefault(userId, 0);
        result.partnerName = "Invite your partner";
        result.partnerScore = 0;
        for (int i = 0; i < partners.length(); i++) {
            JSONObject person = partners.getJSONObject(i);
            int id = person.getInt("id");
            if (id != userId) {
                result.partnerName = person.optString("name", "Partner");
                result.partnerScore = scoreById.getOrDefault(id, 0);
                break;
            }
        }
        result.leader = result.partnerName.equals("Invite your partner") ? "Invite your partner to start scoring together ♡" :
                result.userScore == result.partnerScore ? "It’s a tie!" :
                        (result.userScore > result.partnerScore ? result.userName : result.partnerName) + " is leading";
        return result;
    }

    static JSONObject notifications(String cookie, Long after) throws Exception {
        HttpURLConnection connection = open("/api/widget-notifications" + (after == null ? "" : "?after=" + after), "GET", cookie);
        int status = connection.getResponseCode();
        String response = read(status >= 400 ? connection.getErrorStream() : connection.getInputStream());
        connection.disconnect();
        if (status < 200 || status >= 300) throw apiError(response, "Could not check notifications.");
        return new JSONObject(response);
    }

    static android.graphics.Bitmap themePhoto(String cookie, String slot, long updated) {
        try {
            HttpURLConnection connection = open("/api/theme-image/" + slot + "/" + updated, "GET", cookie);
            if (connection.getResponseCode() != 200) { connection.disconnect(); return null; }
            android.graphics.BitmapFactory.Options options = new android.graphics.BitmapFactory.Options();
            options.inSampleSize = 2;
            try (InputStream input = connection.getInputStream()) {
                return android.graphics.BitmapFactory.decodeStream(input, null, options);
            } finally { connection.disconnect(); }
        } catch (Exception error) { return null; }
    }

    private static HttpURLConnection open(String path, String method, String cookie) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(BASE_URL + path).openConnection();
        connection.setRequestMethod(method);
        connection.setConnectTimeout(8000);
        connection.setReadTimeout(10000);
        connection.setUseCaches(false);
        if (cookie != null) connection.setRequestProperty("Cookie", cookie);
        return connection;
    }

    private static String read(InputStream stream) throws Exception {
        if (stream == null) return "";
        try (InputStream input = stream; ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int count;
            while ((count = input.read(buffer)) >= 0) output.write(buffer, 0, count);
            return new String(output.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private static Exception apiError(String response, String fallback) {
        try { return new IllegalStateException(new JSONObject(response).optString("error", fallback)); }
        catch (Exception ignored) { return new IllegalStateException(fallback); }
    }

    private static String formatMonth(String value) {
        try {
            YearMonth month = YearMonth.parse(value);
            return month.getMonth().getDisplayName(TextStyle.FULL, Locale.ENGLISH) + " " + month.getYear();
        } catch (Exception ignored) { return "This month"; }
    }

    static final class ScoreSnapshot {
        String month, userName, partnerName, leader, accent = "rose", photo;
        long themeUpdated;
        int userScore, partnerScore;
    }
}
